
/**
 * @fileoverview Type Resolver - validates IR against a type registry.
 *
 * This module resolves type references in the IR against a type registry
 * to verify that:
 * - Element types exist and are registered
 * - Properties exist on their target types
 * - Attached properties reference valid owner types
 *
 * The resolver can work with any type registry that implements the expected
 * interface, such as the runtime TypeRegistry.
 *
 * @module resolver
 */

/**
 * Enumeration of resolver diagnostic codes.
 * @readonly
 * @enum {string}
 */
export const RESOLVER_DIAGNOSTICS = Object.freeze({
  /** Type is not registered in the type registry */
  UnknownType: "UnknownType",
  /** Property does not exist on the type */
  UnknownProperty: "UnknownProperty",
  /** Attached property owner type not found */
  UnknownAttachedPropertyOwner: "UnknownAttachedPropertyOwner",
  /** Content property not found on type */
  InvalidContentProperty: "InvalidContentProperty",
});

/**
 * @typedef {Object} ResolverDiagnostic
 * @property {string} code - Diagnostic code from RESOLVER_DIAGNOSTICS
 * @property {string} message - Human-readable error message
 * @property {Object|null} location - Source location info
 */

/**
 * @typedef {Object} TypeInfo
 * @property {string} name - Type name
 * @property {Set<string>} [dependencyProperties] - Set of dependency property names
 * @property {Set<string>} [attachedProperties] - Set of attached property names
 * @property {string} [contentProperty] - Name of the content property
 * @property {Object} [baseType] - Base type info
 */

/**
 * @typedef {Object} TypeRegistry
 * @property {function(string, string): TypeInfo|undefined} getType - Get type by namespace and name
 * @property {function(string): boolean} hasType - Check if type exists
 */

/**
 * @typedef {Object} ResolverOptions
 * @property {boolean} [strict=false] - Fail on any unknown type/property
 * @property {boolean} [allowUnknownTypes=true] - Skip unknown type errors
 * @property {boolean} [allowUnknownProperties=false] - Skip unknown property errors
 * @property {string[]} [ignoredPrefixes] - Property prefixes to ignore (e.g., ["xmlns"])
 */

/**
 * Create a resolver diagnostic object.
 *
 * @param {string} code - Diagnostic code
 * @param {string} message - Error message
 * @param {Object|null} location - Source location
 * @returns {ResolverDiagnostic} Diagnostic object
 * @private
 */
function makeDiagnostic(code, message, location) {
  return { code, message, location };
}

/**
 * Check if a property should be ignored during resolution.
 *
 * @param {import("./ir.js").AttributeIR} attr - Attribute to check
 * @param {string[]} ignoredPrefixes - Prefixes to ignore
 * @returns {boolean} True if property should be ignored
 * @private
 */
function shouldIgnoreProperty(attr, ignoredPrefixes = ["xmlns"]) {
  const prop = attr.property;
  const owner = attr.owner;

  // Always skip xmlns declarations
  if (prop === "xmlns" || owner === "xmlns") return true;

  // Check for ignored prefixes
  for (const prefix of ignoredPrefixes) {
    if (prop.startsWith(prefix + ":")) return true;
    if (owner === prefix) return true;
  }

  return false;
}

/**
 * Resolve and validate an element and its attributes against a type registry.
 *
 * @param {import("./ir.js").ElementIR} element - Element to resolve
 * @param {TypeRegistry} registry - Type registry
 * @param {ResolverDiagnostic[]} diagnostics - Array to push diagnostics into
 * @param {ResolverOptions} options - Resolver options
 * @private
 */
function resolveElement(element, registry, diagnostics, options = {}) {
  // Try to resolve the element type
  const type = registry.getType?.(element.namespaceUri, element.typeName);

  if (!type && !options.allowUnknownTypes) {
    diagnostics.push(
      makeDiagnostic(
        RESOLVER_DIAGNOSTICS.UnknownType,
        `Unknown type '${element.typeName}' in namespace '${element.namespaceUri || "(default)"}'`,
        element.location
      )
    );
  }

  // Validate each attribute
  for (const attr of element.attributes) {
    // Skip ignored properties
    if (shouldIgnoreProperty(attr, options.ignoredPrefixes)) {
      continue;
    }

    // If we couldn't resolve the element type, we can't validate properties
    if (!type) {
      continue;
    }

    const isAttached = Boolean(attr.owner);

    if (isAttached) {
      // Validate attached property
      const ownerType =
        registry.getType?.(element.namespaceUri, attr.owner) || registry.getType?.("", attr.owner);

      if (!ownerType) {
        if (!options.allowUnknownProperties) {
          diagnostics.push(
            makeDiagnostic(
              RESOLVER_DIAGNOSTICS.UnknownAttachedPropertyOwner,
              `Unknown attached property owner '${attr.owner}' for '${attr.owner}.${attr.property}'`,
              attr.location
            )
          );
        }
      } else if (!ownerType.attachedProperties?.has(attr.property)) {
        if (!options.allowUnknownProperties) {
          diagnostics.push(
            makeDiagnostic(
              RESOLVER_DIAGNOSTICS.UnknownProperty,
              `Unknown attached property '${attr.owner}.${attr.property}'`,
              attr.location
            )
          );
        }
      }
    } else {
      // Validate regular property
      // Check if property exists on type or any base type
      const hasProperty = checkPropertyExists(type, attr.property);

      if (!hasProperty && !options.allowUnknownProperties) {
        diagnostics.push(
          makeDiagnostic(
            RESOLVER_DIAGNOSTICS.UnknownProperty,
            `Unknown property '${attr.property}' on type '${element.typeName}'`,
            attr.location
          )
        );
      }
    }
  }

  // Recursively resolve children
  for (const child of element.children) {
    if (child && child.kind === "Element") {
      resolveElement(child, registry, diagnostics, options);
    }
  }
}

/**
 * Check if a property exists on a type or its base types.
 *
 * @param {TypeInfo} type - Type to check
 * @param {string} propertyName - Property name
 * @returns {boolean} True if property exists
 * @private
 */
function checkPropertyExists(type, propertyName) {
  // Check dependency properties
  if (type.dependencyProperties?.has(propertyName)) {
    return true;
  }

  // Check CLR-style properties if available
  if (type.properties?.has?.(propertyName)) {
    return true;
  }

  // Check base type
  if (type.baseType) {
    return checkPropertyExists(type.baseType, propertyName);
  }

  return false;
}

/**
 * Resolve and validate an IR document against a type registry.
 *
 * This is the main entry point for type resolution. It walks the IR tree
 * and validates all type and property references against the registry.
 *
 * @param {import("./ir.js").DocumentIR} ir - IR document to resolve
 * @param {TypeRegistry} registry - Type registry for resolution
 * @param {ResolverOptions} [options={}] - Resolver options
 * @returns {ResolverDiagnostic[]} Array of diagnostics found
 *
 * @example
 * import { resolveIR, RESOLVER_DIAGNOSTICS } from "./resolver.js";
 * import { TypeRegistry } from "@jsxaml/runtime";
 *
 * const registry = new TypeRegistry();
 * registry.register("Button", { dependencyProperties: new Set(["Content"]) });
 *
 * const diagnostics = resolveIR(ir, registry);
 * if (diagnostics.length > 0) {
 *   console.error("Resolution errors:", diagnostics);
 * }
 */
export function resolveIR(ir, registry, options = {}) {
  const diagnostics = [];

  // Default options
  const resolvedOptions = {
    allowUnknownTypes: true,
    allowUnknownProperties: false,
    ignoredPrefixes: ["xmlns"],
    ...options,
  };

  if (ir.kind === "Document") {
    for (const child of ir.children) {
      if (child && child.kind === "Element") {
        resolveElement(child, registry, diagnostics, resolvedOptions);
      }
    }
  }

  return diagnostics;
}

/**
 * Create a type registry adapter for the runtime TypeRegistry.
 *
 * This wraps the runtime TypeRegistry to conform to the resolver's
 * expected interface.
 *
 * @param {Object} runtimeRegistry - Runtime TypeRegistry instance
 * @returns {TypeRegistry} Adapted type registry
 */
export function createRegistryAdapter(runtimeRegistry) {
  return {
    getType(namespaceUri, typeName) {
      // Try to get from registry by name
      const registration = runtimeRegistry.get?.(typeName);
      if (!registration) return undefined;

      // Build TypeInfo from registration
      return {
        name: typeName,
        dependencyProperties: new Set(Object.keys(registration.dependencyProperties || {})),
        attachedProperties: new Set(Object.keys(registration.attachedProperties || {})),
        contentProperty: registration.contentProperty,
        baseType: registration.extends ? this.getType(namespaceUri, registration.extends) : undefined,
      };
    },

    hasType(typeName) {
      return runtimeRegistry.has?.(typeName) ?? false;
    },
  };
}
