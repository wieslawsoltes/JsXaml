import { describe, it, expect, beforeEach } from "vitest";
import {
  DependencyProperty,
  DependencyPropertyRegistry,
  DependencyObject,
  ValuePrecedence,
} from "../src/dependency-property.js";

// Test classes
class TestObject extends DependencyObject {}
class DerivedTestObject extends TestObject {}

describe("DependencyProperty", () => {
  beforeEach(() => {
    DependencyPropertyRegistry.clear();
  });

  describe("registration", () => {
    it("registers a basic dependency property", () => {
      const dp = DependencyProperty.register("Text", TestObject, {
        defaultValue: "",
      });

      expect(dp.name).toBe("Text");
      expect(dp.ownerType).toBe(TestObject);
      expect(dp.metadata.defaultValue).toBe("");
      expect(dp.isReadOnly).toBe(false);
      expect(dp.isAttached).toBe(false);
    });

    it("registers a read-only dependency property", () => {
      const { property, key } = DependencyProperty.registerReadOnly("Count", TestObject, {
        defaultValue: 0,
      });

      expect(property.isReadOnly).toBe(true);
      expect(key.property).toBe(property);
    });

    it("registers an attached property", () => {
      const dp = DependencyProperty.registerAttached("Row", TestObject, {
        defaultValue: 0,
      });

      expect(dp.isAttached).toBe(true);
    });

    it("throws when registering duplicate properties", () => {
      DependencyProperty.register("Name", TestObject);
      expect(() => DependencyProperty.register("Name", TestObject)).toThrow();
    });
  });

  describe("value precedence", () => {
    it("returns default value when no value set", () => {
      const dp = DependencyProperty.register("Value", TestObject, {
        defaultValue: 42,
      });

      const obj = new TestObject();
      expect(obj.getValue(dp)).toBe(42);
    });

    it("local value overrides default", () => {
      const dp = DependencyProperty.register("Value", TestObject, {
        defaultValue: 0,
      });

      const obj = new TestObject();
      obj.setValue(dp, 100);
      expect(obj.getValue(dp)).toBe(100);
    });

    it("higher precedence values override lower ones", () => {
      const dp = DependencyProperty.register("Value", TestObject, {
        defaultValue: 0,
      });

      const obj = new TestObject();
      obj.setValueWithPrecedence(dp, 10, ValuePrecedence.StyleSetter);
      obj.setValueWithPrecedence(dp, 20, ValuePrecedence.Local);
      expect(obj.getValue(dp)).toBe(20);

      obj.setValueWithPrecedence(dp, 30, ValuePrecedence.Animation);
      expect(obj.getValue(dp)).toBe(30);
    });

    it("clearing local value reveals lower precedence value", () => {
      const dp = DependencyProperty.register("Value", TestObject, {
        defaultValue: 0,
      });

      const obj = new TestObject();
      obj.setValueWithPrecedence(dp, 10, ValuePrecedence.StyleSetter);
      obj.setValue(dp, 20);
      expect(obj.getValue(dp)).toBe(20);

      obj.clearValue(dp);
      expect(obj.getValue(dp)).toBe(10);
    });
  });

  describe("validation and coercion", () => {
    it("validates values on set", () => {
      const dp = DependencyProperty.register("Positive", TestObject, {
        defaultValue: 0,
        validate: (v) => v >= 0,
      });

      const obj = new TestObject();
      expect(() => obj.setValue(dp, -1)).toThrow();
      obj.setValue(dp, 5);
      expect(obj.getValue(dp)).toBe(5);
    });

    it("coerces values on get", () => {
      const dp = DependencyProperty.register("Clamped", TestObject, {
        defaultValue: 50,
        coerce: (v) => Math.max(0, Math.min(100, v)),
      });

      const obj = new TestObject();
      obj.setValue(dp, 200);
      expect(obj.getValue(dp)).toBe(100);

      obj.setValue(dp, -50);
      expect(obj.getValue(dp)).toBe(0);
    });
  });

  describe("change notifications", () => {
    it("calls propertyChanged callback", () => {
      let callCount = 0;
      let lastArgs = null;

      const dp = DependencyProperty.register("Notified", TestObject, {
        defaultValue: null,
        propertyChanged: (obj, args) => {
          callCount++;
          lastArgs = args;
        },
      });

      const obj = new TestObject();
      obj.setValue(dp, "hello");

      expect(callCount).toBe(1);
      expect(lastArgs.oldValue).toBeNull();
      expect(lastArgs.newValue).toBe("hello");
    });

    it("notifies registered handlers", () => {
      const dp = DependencyProperty.register("Observed", TestObject, {
        defaultValue: 0,
      });

      const obj = new TestObject();
      const changes = [];

      obj.addPropertyChangedHandler((args) => {
        changes.push({ old: args.oldValue, new: args.newValue });
      });

      obj.setValue(dp, 1);
      obj.setValue(dp, 2);

      expect(changes).toEqual([
        { old: 0, new: 1 },
        { old: 1, new: 2 },
      ]);
    });

    it("does not notify when value unchanged", () => {
      let callCount = 0;
      const dp = DependencyProperty.register("Stable", TestObject, {
        defaultValue: 0,
        propertyChanged: () => callCount++,
      });

      const obj = new TestObject();
      obj.setValue(dp, 5);
      obj.setValue(dp, 5);

      expect(callCount).toBe(1);
    });
  });

  describe("inheritance", () => {
    it("inherits values from parent", () => {
      const dp = DependencyProperty.register("Inherited", TestObject, {
        defaultValue: "default",
        inherits: true,
      });

      const parent = new TestObject();
      const child = new TestObject();
      child.setInheritanceParent(parent);

      parent.setValue(dp, "fromParent");
      expect(child.getValue(dp)).toBe("fromParent");
    });

    it("local value overrides inherited value", () => {
      const dp = DependencyProperty.register("Overridden", TestObject, {
        defaultValue: "default",
        inherits: true,
      });

      const parent = new TestObject();
      const child = new TestObject();
      child.setInheritanceParent(parent);

      parent.setValue(dp, "fromParent");
      child.setValue(dp, "local");
      expect(child.getValue(dp)).toBe("local");
    });
  });
});
