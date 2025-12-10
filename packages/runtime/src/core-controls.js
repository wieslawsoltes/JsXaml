import { registerType, typeRegistry } from "./type-registry.js";

export const CONTROL_NAMESPACE = "urn:controls";

function dp(name, options = {}) {
  return {
    name,
    defaultValue: options.defaultValue,
    inherits: options.inherits,
    affectsMeasure: options.affectsMeasure,
    affectsArrange: options.affectsArrange,
    affectsRender: options.affectsRender
  };
}

function attached(name, options = {}) {
  return {
    name,
    defaultValue: options.defaultValue,
    inherits: options.inherits,
    affectsMeasure: options.affectsMeasure,
    affectsArrange: options.affectsArrange,
    affectsRender: options.affectsRender
  };
}

function evt(name, routingStrategy = "Bubble") {
  return { name, routingStrategy };
}

function register(ns, def, registry) {
  return registry.registerType
    ? registry.registerType({ namespace: ns, ...def })
    : registerType({ namespace: ns, ...def });
}

export function registerCoreControls(registry = typeRegistry) {
  register(CONTROL_NAMESPACE, {
    typeName: "TextBlock",
    dependencyProperties: [dp("Text", { defaultValue: "" }), dp("FontSize")],
    events: []
  }, registry);

  register(CONTROL_NAMESPACE, {
    typeName: "Button",
    baseType: "ContentControl",
    dependencyProperties: [
      dp("Content", { defaultValue: null }),
      dp("IsEnabled", { defaultValue: true, affectsRender: true })
    ],
    events: [evt("Click")]
  }, registry);

  register(CONTROL_NAMESPACE, {
    typeName: "ContentControl",
    dependencyProperties: [dp("Content", { defaultValue: null })],
    events: []
  }, registry);

  register(CONTROL_NAMESPACE, {
    typeName: "Grid",
    dependencyProperties: [
      dp("RowDefinitions", { defaultValue: "" }),
      dp("ColumnDefinitions", { defaultValue: "" })
    ],
    attachedProperties: [
      attached("Row", { defaultValue: 0, affectsArrange: true }),
      attached("Column", { defaultValue: 0, affectsArrange: true }),
      attached("RowSpan", { defaultValue: 1, affectsArrange: true }),
      attached("ColumnSpan", { defaultValue: 1, affectsArrange: true })
    ]
  }, registry);

  register(CONTROL_NAMESPACE, {
    typeName: "StackPanel",
    dependencyProperties: [dp("Orientation", { defaultValue: "Vertical", affectsMeasure: true })]
  }, registry);

  register(CONTROL_NAMESPACE, {
    typeName: "Border",
    dependencyProperties: [
      dp("Background", { defaultValue: null, affectsRender: true }),
      dp("BorderThickness", { defaultValue: 0, affectsMeasure: true, affectsArrange: true })
    ]
  }, registry);

  register(CONTROL_NAMESPACE, {
    typeName: "ScrollViewer",
    dependencyProperties: [
      dp("HorizontalScrollBarVisibility", { defaultValue: "Auto", affectsMeasure: true }),
      dp("VerticalScrollBarVisibility", { defaultValue: "Auto", affectsMeasure: true })
    ]
  }, registry);

  register(CONTROL_NAMESPACE, {
    typeName: "ViewBox",
    dependencyProperties: [dp("Stretch", { defaultValue: "Uniform", affectsArrange: true })]
  }, registry);

  return registry;
}
