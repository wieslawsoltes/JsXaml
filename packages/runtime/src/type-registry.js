const RESERVED_NAMESPACES = new Set([
  "http://www.w3.org/XML/1998/namespace",
  "http://www.w3.org/2000/xmlns/"
]);

function normalizeDependencyProperty(dp) {
  if (!dp || !dp.name) {
    throw new Error("Dependency property requires a name");
  }

  return {
    name: dp.name,
    metadata: {
      defaultValue: dp.defaultValue,
      inherits: Boolean(dp.inherits),
      affectsMeasure: Boolean(dp.affectsMeasure),
      affectsArrange: Boolean(dp.affectsArrange),
      affectsRender: Boolean(dp.affectsRender),
      isAttached: false,
      validate: dp.validate || null,
      coerce: dp.coerce || null
    }
  };
}

function normalizeAttachedProperty(ap, ownerType) {
  if (!ap || !ap.name) {
    throw new Error("Attached property requires a name");
  }

  return {
    name: ap.name,
    ownerType,
    metadata: {
      defaultValue: ap.defaultValue,
      inherits: Boolean(ap.inherits),
      affectsMeasure: Boolean(ap.affectsMeasure),
      affectsArrange: Boolean(ap.affectsArrange),
      affectsRender: Boolean(ap.affectsRender),
      isAttached: true,
      validate: ap.validate || null,
      coerce: ap.coerce || null
    }
  };
}

function normalizeEvent(evt) {
  if (!evt || !evt.name) {
    throw new Error("Event requires a name");
  }

  return {
    name: evt.name,
    routingStrategy: evt.routingStrategy || "Bubble"
  };
}

class TypeRegistry {
  constructor() {
    this.types = new Map();
  }

  clear() {
    this.types.clear();
  }

  makeKey(namespace, typeName) {
    return `${namespace ?? ""}:${typeName}`;
  }

  registerType(definition) {
    if (!definition || !definition.typeName) {
      throw new Error("Type definition requires typeName");
    }
    if (RESERVED_NAMESPACES.has(definition.namespace)) {
      throw new Error(`Namespace '${definition.namespace}' is reserved`);
    }

    const key = this.makeKey(definition.namespace, definition.typeName);
    if (this.types.has(key)) {
      throw new Error(`Type already registered: ${key}`);
    }

    const depProps = new Map();
    for (const dp of definition.dependencyProperties ?? []) {
      depProps.set(dp.name, normalizeDependencyProperty(dp));
    }

    const attachedProps = new Map();
    for (const ap of definition.attachedProperties ?? []) {
      attachedProps.set(ap.name, normalizeAttachedProperty(ap, definition.typeName));
    }

    const events = new Map();
    for (const evt of definition.events ?? []) {
      events.set(evt.name, normalizeEvent(evt));
    }

    const typeInfo = {
      typeName: definition.typeName,
      namespace: definition.namespace ?? "",
      baseType: definition.baseType ?? null,
      dependencyProperties: depProps,
      attachedProperties: attachedProps,
      events,
      defaultTemplate: definition.defaultTemplate ?? null
    };

    this.types.set(key, typeInfo);
    return typeInfo;
  }

  getType(namespace, typeName) {
    if (typeName === undefined && typeof namespace === "string" && namespace.includes(":")) {
      const [ns, name] = namespace.split(":");
      return this.types.get(this.makeKey(ns, name)) ?? null;
    }
    return this.types.get(this.makeKey(namespace, typeName)) ?? null;
  }

  hasType(namespace, typeName) {
    return Boolean(this.getType(namespace, typeName));
  }

  listTypes() {
    return Array.from(this.types.values());
  }
}

export const typeRegistry = new TypeRegistry();

export function registerType(definition) {
  return typeRegistry.registerType(definition);
}

export function getType(namespace, typeName) {
  return typeRegistry.getType(namespace, typeName);
}

export function hasType(namespace, typeName) {
  return typeRegistry.hasType(namespace, typeName);
}

export function listTypes() {
  return typeRegistry.listTypes();
}
