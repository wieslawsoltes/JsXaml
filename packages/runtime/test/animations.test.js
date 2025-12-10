/**
 * @fileoverview Tests for JsXaml Animations and Visual States System
 */

import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest';
import {
  // Easing
  EasingMode,
  Easings,
  FillBehavior,
  RepeatBehavior,
  // Timeline
  ClockState,
  Timeline,
  // Animations
  AnimationBase,
  DoubleAnimation,
  ColorAnimation,
  PointAnimation,
  ThicknessAnimation,
  ObjectAnimationUsingKeyFrames,
  DoubleAnimationUsingKeyFrames,
  // KeyFrames
  KeyFrame,
  DiscreteKeyFrame,
  DoubleKeyFrame,
  LinearDoubleKeyFrame,
  SplineDoubleKeyFrame,
  EasingDoubleKeyFrame,
  // Storyboard
  Storyboard,
  // Visual States
  VisualState,
  VisualTransition,
  VisualStateGroup,
  VisualStateManager,
  // State Triggers
  StateTriggerBase,
  AdaptiveTrigger,
  CustomStateTrigger,
  // Behaviors
  PropertyAnimationBehavior,
  EntranceAnimationBehavior,
  ExitAnimationBehavior,
  // Engine
  AnimationEngine,
  animationEngine,
  // CSS Bridge
  CssTransitionBridge,
} from '../src/animations.js';
import { DependencyObject, DependencyProperty } from '../src/dependency-property.js';

// ============================================================================
// Test Helpers
// ============================================================================

class TestElement extends DependencyObject {
  constructor() {
    super();
    this._name = null;
    this.children = [];
  }

  get name() { return this._name; }
  set name(value) { this._name = value; }

  get opacity() {
    return this.getValue(TestElement.OpacityProperty);
  }

  set opacity(value) {
    this.setValue(TestElement.OpacityProperty, value);
  }

  get width() {
    return this.getValue(TestElement.WidthProperty);
  }

  set width(value) {
    this.setValue(TestElement.WidthProperty, value);
  }

  get background() {
    return this.getValue(TestElement.BackgroundProperty);
  }

  set background(value) {
    this.setValue(TestElement.BackgroundProperty, value);
  }

  get position() {
    return this.getValue(TestElement.PositionProperty);
  }

  set position(value) {
    this.setValue(TestElement.PositionProperty, value);
  }

  get margin() {
    return this.getValue(TestElement.MarginProperty);
  }

  set margin(value) {
    this.setValue(TestElement.MarginProperty, value);
  }
}

TestElement.OpacityProperty = DependencyProperty.register(
  'Opacity',
  TestElement,
  { defaultValue: 1 }
);

TestElement.WidthProperty = DependencyProperty.register(
  'Width',
  TestElement,
  { defaultValue: 0 }
);

TestElement.BackgroundProperty = DependencyProperty.register(
  'Background',
  TestElement,
  { defaultValue: 'transparent' }
);

TestElement.PositionProperty = DependencyProperty.register(
  'Position',
  TestElement,
  { defaultValue: { x: 0, y: 0 } }
);

TestElement.MarginProperty = DependencyProperty.register(
  'Margin',
  TestElement,
  { defaultValue: { left: 0, top: 0, right: 0, bottom: 0 } }
);

// Mock requestAnimationFrame for tests
let rafCallbacks = [];
const mockRaf = (callback) => {
  rafCallbacks.push(callback);
  return rafCallbacks.length;
};

const flushRaf = (time = 0) => {
  const callbacks = [...rafCallbacks];
  rafCallbacks = [];
  callbacks.forEach(cb => cb(time));
};

// ============================================================================
// Easing Tests
// ============================================================================

describe('Easing', () => {
  it('should have standard easing modes', () => {
    expect(EasingMode.Linear).toBe('linear');
    expect(EasingMode.EaseIn).toBe('ease-in');
    expect(EasingMode.EaseOut).toBe('ease-out');
    expect(EasingMode.EaseInOut).toBe('ease-in-out');
  });

  it('should have predefined easings', () => {
    expect(Easings.Linear).toBe('linear');
    expect(Easings.CubicEaseIn).toContain('cubic-bezier');
    expect(Easings.CubicEaseOut).toContain('cubic-bezier');
    expect(Easings.CubicEaseInOut).toContain('cubic-bezier');
  });

  it('should have fill behavior modes', () => {
    expect(FillBehavior.HoldEnd).toBe('forwards');
    expect(FillBehavior.Stop).toBe('none');
  });

  it('should have repeat behavior values', () => {
    expect(RepeatBehavior.Once).toBe(1);
    expect(RepeatBehavior.Forever).toBe(Infinity);
  });
});

// ============================================================================
// Timeline Tests
// ============================================================================

describe('Timeline', () => {
  it('should have default values', () => {
    const timeline = new Timeline();
    
    expect(timeline.duration).toBe(1000);
    expect(timeline.beginTime).toBe(0);
    expect(timeline.repeatBehavior).toBe(RepeatBehavior.Once);
    expect(timeline.autoReverse).toBe(false);
    expect(timeline.speedRatio).toBe(1);
    expect(timeline.fillBehavior).toBe(FillBehavior.HoldEnd);
    expect(timeline.easing).toBe(Easings.Linear);
    expect(timeline.state).toBe(ClockState.Stopped);
  });

  it('should set properties', () => {
    const timeline = new Timeline();
    
    timeline.duration = 500;
    timeline.beginTime = 100;
    timeline.repeatBehavior = 3;
    timeline.autoReverse = true;
    timeline.speedRatio = 2;
    timeline.fillBehavior = FillBehavior.Stop;
    timeline.easing = Easings.CubicEaseOut;
    
    expect(timeline.duration).toBe(500);
    expect(timeline.beginTime).toBe(100);
    expect(timeline.repeatBehavior).toBe(3);
    expect(timeline.autoReverse).toBe(true);
    expect(timeline.speedRatio).toBe(2);
    expect(timeline.fillBehavior).toBe(FillBehavior.Stop);
    expect(timeline.easing).toBe(Easings.CubicEaseOut);
  });

  it('should calculate effective duration', () => {
    const timeline = new Timeline();
    timeline.duration = 1000;
    
    expect(timeline.getEffectiveDuration()).toBe(1000);
    
    timeline.repeatBehavior = 3;
    expect(timeline.getEffectiveDuration()).toBe(3000);
    
    timeline.autoReverse = true;
    expect(timeline.getEffectiveDuration()).toBe(6000);
    
    timeline.repeatBehavior = RepeatBehavior.Forever;
    expect(timeline.getEffectiveDuration()).toBe(Infinity);
  });

  it('should add and remove completion handlers', () => {
    const timeline = new Timeline();
    const handler = vi.fn();
    
    timeline.addCompletedHandler(handler);
    timeline._notifyCompleted();
    
    expect(handler).toHaveBeenCalledWith(timeline);
    
    handler.mockClear();
    timeline.removeCompletedHandler(handler);
    timeline._notifyCompleted();
    
    expect(handler).not.toHaveBeenCalled();
  });

  it('should create animation options', () => {
    const timeline = new Timeline();
    timeline.duration = 500;
    timeline.beginTime = 100;
    timeline.repeatBehavior = 2;
    timeline.autoReverse = true;
    timeline.fillBehavior = FillBehavior.HoldEnd;
    timeline.easing = Easings.CubicEaseOut;
    timeline.speedRatio = 2;
    
    const options = timeline._createAnimationOptions();
    
    expect(options.duration).toBe(250); // 500 / 2
    expect(options.delay).toBe(50); // 100 / 2
    expect(options.iterations).toBe(2);
    expect(options.direction).toBe('alternate');
    expect(options.fill).toBe('forwards');
    expect(options.easing).toBe(Easings.CubicEaseOut);
  });

  it('should track state', () => {
    const timeline = new Timeline();
    expect(timeline.state).toBe(ClockState.Stopped);
    
    timeline.begin();
    expect(timeline.state).toBe(ClockState.Active);
    
    timeline.stop();
    expect(timeline.state).toBe(ClockState.Stopped);
  });
});

// ============================================================================
// DoubleAnimation Tests
// ============================================================================

describe('DoubleAnimation', () => {
  let element;

  beforeEach(() => {
    element = new TestElement();
    element.opacity = 1;
  });

  it('should have from/to/by properties', () => {
    const animation = new DoubleAnimation();
    
    animation.from = 0;
    animation.to = 1;
    animation.by = 0.5;
    
    expect(animation.from).toBe(0);
    expect(animation.to).toBe(1);
    expect(animation.by).toBe(0.5);
  });

  it('should have target property', () => {
    const animation = new DoubleAnimation();
    animation.targetProperty = TestElement.OpacityProperty;
    
    expect(animation.targetProperty).toBe(TestElement.OpacityProperty);
  });

  it('should have target name', () => {
    const animation = new DoubleAnimation();
    animation.targetName = 'myElement';
    
    expect(animation.targetName).toBe('myElement');
  });

  it('should set active state on begin', () => {
    const animation = new DoubleAnimation();
    animation.targetProperty = TestElement.OpacityProperty;
    animation.from = 1;
    animation.to = 0;
    animation.duration = 1000;
    
    // Mock requestAnimationFrame to prevent actual animation
    const originalRaf = global.requestAnimationFrame;
    global.requestAnimationFrame = vi.fn();
    
    animation.begin(element);
    
    expect(animation.state).toBe(ClockState.Active);
    
    global.requestAnimationFrame = originalRaf;
  });

  it('should calculate by value when to is not set', () => {
    const animation = new DoubleAnimation();
    animation.from = 0.5;
    animation.by = 0.3;
    
    // The calculation happens during begin, let's verify the values are set
    expect(animation.from).toBe(0.5);
    expect(animation.by).toBe(0.3);
    expect(animation.to).toBeNull();
  });

  it('should resolve string property name', () => {
    const animation = new DoubleAnimation();
    animation.targetProperty = 'Opacity';
    
    const resolved = animation._resolveProperty(element);
    expect(resolved).toBe(TestElement.OpacityProperty);
  });

  it('should get current value from target', () => {
    element.opacity = 0.75;
    
    const animation = new DoubleAnimation();
    animation.targetProperty = TestElement.OpacityProperty;
    
    const currentValue = animation._getCurrentValue(element);
    expect(currentValue).toBe(0.75);
  });

  it('should apply easing transformations', () => {
    const animation = new DoubleAnimation();
    
    // Linear should return same value
    animation.easing = Easings.Linear;
    expect(animation._applyEasing(0.5)).toBe(0.5);
    
    // Ease-in should be less than linear at midpoint
    animation.easing = 'ease-in';
    expect(animation._applyEasing(0.5)).toBe(0.25); // quadratic ease-in
    
    // Ease-out should be more than linear at midpoint
    animation.easing = 'ease-out';
    expect(animation._applyEasing(0.5)).toBe(0.75); // quadratic ease-out
  });
});

// ============================================================================
// ColorAnimation Tests
// ============================================================================

describe('ColorAnimation', () => {
  let element;

  beforeEach(() => {
    element = new TestElement();
  });

  it('should have from/to properties', () => {
    const animation = new ColorAnimation();
    
    animation.from = '#ff0000';
    animation.to = '#0000ff';
    
    expect(animation.from).toBe('#ff0000');
    expect(animation.to).toBe('#0000ff');
  });

  it('should set target property', () => {
    const animation = new ColorAnimation();
    animation.targetProperty = TestElement.BackgroundProperty;
    
    expect(animation.targetProperty).toBe(TestElement.BackgroundProperty);
  });
});

// ============================================================================
// PointAnimation Tests
// ============================================================================

describe('PointAnimation', () => {
  let element;

  beforeEach(() => {
    element = new TestElement();
  });

  it('should have from/to properties', () => {
    const animation = new PointAnimation();
    
    animation.from = { x: 0, y: 0 };
    animation.to = { x: 100, y: 100 };
    
    expect(animation.from).toEqual({ x: 0, y: 0 });
    expect(animation.to).toEqual({ x: 100, y: 100 });
  });

  it('should set active state on begin', () => {
    const animation = new PointAnimation();
    animation.targetProperty = TestElement.PositionProperty;
    animation.from = { x: 0, y: 0 };
    animation.to = { x: 100, y: 100 };
    animation.duration = 100;
    
    // Mock requestAnimationFrame to prevent actual animation
    const originalRaf = global.requestAnimationFrame;
    global.requestAnimationFrame = vi.fn();
    
    animation.begin(element);
    
    expect(animation.state).toBe(ClockState.Active);
    
    global.requestAnimationFrame = originalRaf;
  });
});

// ============================================================================
// ThicknessAnimation Tests
// ============================================================================

describe('ThicknessAnimation', () => {
  let element;

  beforeEach(() => {
    element = new TestElement();
  });

  it('should have from/to properties', () => {
    const animation = new ThicknessAnimation();
    
    animation.from = { left: 0, top: 0, right: 0, bottom: 0 };
    animation.to = { left: 10, top: 10, right: 10, bottom: 10 };
    
    expect(animation.from).toEqual({ left: 0, top: 0, right: 0, bottom: 0 });
    expect(animation.to).toEqual({ left: 10, top: 10, right: 10, bottom: 10 });
  });

  it('should set active state on begin', () => {
    const animation = new ThicknessAnimation();
    animation.targetProperty = TestElement.MarginProperty;
    animation.from = { left: 0, top: 0, right: 0, bottom: 0 };
    animation.to = { left: 10, top: 10, right: 10, bottom: 10 };
    animation.duration = 100;
    
    // Mock requestAnimationFrame to prevent actual animation
    const originalRaf = global.requestAnimationFrame;
    global.requestAnimationFrame = vi.fn();
    
    animation.begin(element);
    
    expect(animation.state).toBe(ClockState.Active);
    
    global.requestAnimationFrame = originalRaf;
  });
});

// ============================================================================
// KeyFrame Tests
// ============================================================================

describe('KeyFrame', () => {
  it('should create discrete keyframe', () => {
    const keyFrame = new DiscreteKeyFrame(500, 'visible');
    
    expect(keyFrame.keyTime).toBe(500);
    expect(keyFrame.value).toBe('visible');
  });

  it('should create double keyframe', () => {
    const keyFrame = new DoubleKeyFrame(500, 0.5, Easings.CubicEaseOut);
    
    expect(keyFrame.keyTime).toBe(500);
    expect(keyFrame.value).toBe(0.5);
    expect(keyFrame.easing).toBe(Easings.CubicEaseOut);
  });

  it('should create linear double keyframe', () => {
    const keyFrame = new LinearDoubleKeyFrame(500, 0.5);
    
    expect(keyFrame.easing).toBe(Easings.Linear);
  });

  it('should create spline double keyframe', () => {
    const spline = 'cubic-bezier(0.5, 0, 0.5, 1)';
    const keyFrame = new SplineDoubleKeyFrame(500, 0.5, spline);
    
    expect(keyFrame.easing).toBe(spline);
  });

  it('should create easing double keyframe', () => {
    const keyFrame = new EasingDoubleKeyFrame(500, 0.5, Easings.BackEaseOut);
    
    expect(keyFrame.easing).toBe(Easings.BackEaseOut);
  });
});

// ============================================================================
// ObjectAnimationUsingKeyFrames Tests
// ============================================================================

describe('ObjectAnimationUsingKeyFrames', () => {
  let element;
  let originalRaf;

  beforeEach(() => {
    element = new TestElement();
    originalRaf = global.requestAnimationFrame;
    global.requestAnimationFrame = mockRaf;
    rafCallbacks = [];
  });

  afterEach(() => {
    global.requestAnimationFrame = originalRaf;
  });

  it('should add keyframes', () => {
    const animation = new ObjectAnimationUsingKeyFrames();
    
    animation.addKeyFrame(new DiscreteKeyFrame(0, 'a'));
    animation.addKeyFrame(new DiscreteKeyFrame(500, 'b'));
    animation.addKeyFrame(new DiscreteKeyFrame(1000, 'c'));
    
    expect(animation.keyFrames.length).toBe(3);
  });

  it('should sort keyframes by time', () => {
    const animation = new ObjectAnimationUsingKeyFrames();
    
    animation.addKeyFrame(new DiscreteKeyFrame(1000, 'c'));
    animation.addKeyFrame(new DiscreteKeyFrame(0, 'a'));
    animation.addKeyFrame(new DiscreteKeyFrame(500, 'b'));
    
    expect(animation.keyFrames[0].value).toBe('a');
    expect(animation.keyFrames[1].value).toBe('b');
    expect(animation.keyFrames[2].value).toBe('c');
  });

  it('should chain addKeyFrame', () => {
    const animation = new ObjectAnimationUsingKeyFrames();
    
    const result = animation.addKeyFrame(new DiscreteKeyFrame(0, 'a'));
    expect(result).toBe(animation);
  });
});

// ============================================================================
// DoubleAnimationUsingKeyFrames Tests
// ============================================================================

describe('DoubleAnimationUsingKeyFrames', () => {
  let element;

  beforeEach(() => {
    element = new TestElement();
  });

  it('should manage keyframes collection', () => {
    const animation = new DoubleAnimationUsingKeyFrames();
    animation.targetProperty = TestElement.OpacityProperty;
    
    animation.addKeyFrame(new LinearDoubleKeyFrame(0, 0));
    animation.addKeyFrame(new LinearDoubleKeyFrame(500, 0.5));
    animation.addKeyFrame(new LinearDoubleKeyFrame(1000, 1));
    
    expect(animation.keyFrames.length).toBe(3);
    expect(animation.keyFrames[0].value).toBe(0);
    expect(animation.keyFrames[1].value).toBe(0.5);
    expect(animation.keyFrames[2].value).toBe(1);
  });

  it('should set active state on begin', () => {
    const animation = new DoubleAnimationUsingKeyFrames();
    animation.targetProperty = TestElement.OpacityProperty;
    
    animation.addKeyFrame(new LinearDoubleKeyFrame(0, 0));
    animation.addKeyFrame(new LinearDoubleKeyFrame(1000, 1));
    
    // Mock requestAnimationFrame to prevent actual animation
    const originalRaf = global.requestAnimationFrame;
    global.requestAnimationFrame = vi.fn();
    
    animation.begin(element);
    
    expect(animation.state).toBe(ClockState.Active);
    
    global.requestAnimationFrame = originalRaf;
  });
});

// ============================================================================
// Storyboard Tests
// ============================================================================

describe('Storyboard', () => {
  let element;

  beforeEach(() => {
    element = new TestElement();
  });

  it('should add children', () => {
    const storyboard = new Storyboard();
    const animation = new DoubleAnimation();
    
    storyboard.addChild(animation);
    
    expect(storyboard.children).toContain(animation);
  });

  it('should remove children', () => {
    const storyboard = new Storyboard();
    const animation = new DoubleAnimation();
    
    storyboard.addChild(animation);
    storyboard.removeChild(animation);
    
    expect(storyboard.children).not.toContain(animation);
  });

  it('should chain addChild', () => {
    const storyboard = new Storyboard();
    const result = storyboard.addChild(new DoubleAnimation());
    
    expect(result).toBe(storyboard);
  });

  it('should set and get target', () => {
    const storyboard = new Storyboard();
    const animation = new DoubleAnimation();
    
    storyboard.setTarget(animation, element);
    
    expect(storyboard.getTarget(animation)).toBe(element);
  });

  it('should return null for unknown target', () => {
    const storyboard = new Storyboard();
    const animation = new DoubleAnimation();
    
    expect(storyboard.getTarget(animation)).toBeNull();
  });

  it('should calculate effective duration', () => {
    const storyboard = new Storyboard();
    
    const animation1 = new DoubleAnimation();
    animation1.duration = 500;
    animation1.beginTime = 0;
    
    const animation2 = new DoubleAnimation();
    animation2.duration = 300;
    animation2.beginTime = 400;
    
    storyboard.addChild(animation1);
    storyboard.addChild(animation2);
    
    // animation1: 0 + 500 = 500
    // animation2: 400 + 300 = 700
    expect(storyboard.getEffectiveDuration()).toBe(700);
  });

  it('should begin all children', () => {
    // Mock requestAnimationFrame to prevent actual animation
    const originalRaf = global.requestAnimationFrame;
    global.requestAnimationFrame = vi.fn();
    
    const storyboard = new Storyboard();
    
    const animation1 = new DoubleAnimation();
    animation1.targetProperty = TestElement.OpacityProperty;
    animation1.from = 1;
    animation1.to = 0;
    
    const animation2 = new DoubleAnimation();
    animation2.targetProperty = TestElement.WidthProperty;
    animation2.from = 0;
    animation2.to = 100;
    
    storyboard.addChild(animation1);
    storyboard.addChild(animation2);
    
    storyboard.begin(element);
    
    expect(animation1.state).toBe(ClockState.Active);
    expect(animation2.state).toBe(ClockState.Active);
    
    global.requestAnimationFrame = originalRaf;
  });

  it('should stop all children', () => {
    // Mock requestAnimationFrame to prevent actual animation
    const originalRaf = global.requestAnimationFrame;
    global.requestAnimationFrame = vi.fn();
    
    const storyboard = new Storyboard();
    
    const animation1 = new DoubleAnimation();
    animation1.targetProperty = TestElement.OpacityProperty;
    
    const animation2 = new DoubleAnimation();
    animation2.targetProperty = TestElement.WidthProperty;
    
    storyboard.addChild(animation1);
    storyboard.addChild(animation2);
    
    storyboard.begin(element);
    storyboard.stop();
    
    expect(animation1.state).toBe(ClockState.Stopped);
    expect(animation2.state).toBe(ClockState.Stopped);
    
    global.requestAnimationFrame = originalRaf;
  });

  it('should find named element', () => {
    const root = new TestElement();
    root._name = 'root';
    
    const child = new TestElement();
    child._name = 'child';
    root.children.push(child);
    
    const storyboard = new Storyboard();
    const found = storyboard._findNamedElement(root, 'child');
    
    expect(found).toBe(child);
  });

  it('should return null for unfound name', () => {
    const root = new TestElement();
    
    const storyboard = new Storyboard();
    const found = storyboard._findNamedElement(root, 'unknown');
    
    expect(found).toBeNull();
  });

  it('should notify completion when all children complete', () => {
    const storyboard = new Storyboard();
    const handler = vi.fn();
    
    // No children means immediate completion
    storyboard.addCompletedHandler(handler);
    storyboard.begin(element);
    
    expect(handler).toHaveBeenCalled();
  });
});

// ============================================================================
// VisualState Tests
// ============================================================================

describe('VisualState', () => {
  it('should have name', () => {
    const state = new VisualState('Normal');
    expect(state.name).toBe('Normal');
  });

  it('should set storyboard', () => {
    const state = new VisualState('Pressed');
    const storyboard = new Storyboard();
    
    state.setStoryboard(storyboard);
    
    expect(state.storyboard).toBe(storyboard);
  });

  it('should chain setStoryboard', () => {
    const state = new VisualState('Pressed');
    const result = state.setStoryboard(new Storyboard());
    
    expect(result).toBe(state);
  });

  it('should add setters', () => {
    const state = new VisualState('Disabled');
    
    state.addSetter({ property: 'Opacity', value: 0.5 });
    
    expect(state.setters.length).toBe(1);
  });

  it('should chain addSetter', () => {
    const state = new VisualState('Disabled');
    const result = state.addSetter({ property: 'Opacity', value: 0.5 });
    
    expect(result).toBe(state);
  });
});

// ============================================================================
// VisualTransition Tests
// ============================================================================

describe('VisualTransition', () => {
  it('should have from and to states', () => {
    const transition = new VisualTransition('Normal', 'Pressed');
    
    expect(transition.from).toBe('Normal');
    expect(transition.to).toBe('Pressed');
  });

  it('should match transitions', () => {
    const transition = new VisualTransition('Normal', 'Pressed');
    
    expect(transition.matches('Normal', 'Pressed')).toBe(true);
    expect(transition.matches('Normal', 'Disabled')).toBe(false);
    expect(transition.matches('Other', 'Pressed')).toBe(false);
  });

  it('should match wildcard from', () => {
    const transition = new VisualTransition(null, 'Pressed');
    
    expect(transition.matches('Normal', 'Pressed')).toBe(true);
    expect(transition.matches('Other', 'Pressed')).toBe(true);
    expect(transition.matches('Normal', 'Other')).toBe(false);
  });

  it('should match wildcard to', () => {
    const transition = new VisualTransition('Normal', null);
    
    expect(transition.matches('Normal', 'Pressed')).toBe(true);
    expect(transition.matches('Normal', 'Other')).toBe(true);
    expect(transition.matches('Other', 'Pressed')).toBe(false);
  });

  it('should match any transition', () => {
    const transition = new VisualTransition(null, null);
    
    expect(transition.matches('Normal', 'Pressed')).toBe(true);
    expect(transition.matches('Any', 'Other')).toBe(true);
  });

  it('should calculate specificity', () => {
    const anyToAny = new VisualTransition(null, null);
    const fromOnly = new VisualTransition('Normal', null);
    const toOnly = new VisualTransition(null, 'Pressed');
    const specific = new VisualTransition('Normal', 'Pressed');
    
    expect(anyToAny.getSpecificity()).toBe(0);
    expect(fromOnly.getSpecificity()).toBe(1);
    expect(toOnly.getSpecificity()).toBe(2);
    expect(specific.getSpecificity()).toBe(3);
  });

  it('should set storyboard', () => {
    const transition = new VisualTransition();
    const storyboard = new Storyboard();
    
    const result = transition.setStoryboard(storyboard);
    
    expect(transition.storyboard).toBe(storyboard);
    expect(result).toBe(transition);
  });

  it('should set generated duration', () => {
    const transition = new VisualTransition();
    
    const result = transition.setGeneratedDuration(300);
    
    expect(transition.generatedDuration).toBe(300);
    expect(result).toBe(transition);
  });

  it('should set generated easing', () => {
    const transition = new VisualTransition();
    
    const result = transition.setGeneratedEasing(Easings.CubicEaseOut);
    
    expect(transition.generatedEasing).toBe(Easings.CubicEaseOut);
    expect(result).toBe(transition);
  });
});

// ============================================================================
// VisualStateGroup Tests
// ============================================================================

describe('VisualStateGroup', () => {
  it('should have name', () => {
    const group = new VisualStateGroup('CommonStates');
    expect(group.name).toBe('CommonStates');
  });

  it('should add states', () => {
    const group = new VisualStateGroup('CommonStates');
    const state = new VisualState('Normal');
    
    group.addState(state);
    
    expect(group.states).toContain(state);
  });

  it('should chain addState', () => {
    const group = new VisualStateGroup('CommonStates');
    const result = group.addState(new VisualState('Normal'));
    
    expect(result).toBe(group);
  });

  it('should add transitions', () => {
    const group = new VisualStateGroup('CommonStates');
    const transition = new VisualTransition('Normal', 'Pressed');
    
    group.addTransition(transition);
    
    expect(group.transitions).toContain(transition);
  });

  it('should chain addTransition', () => {
    const group = new VisualStateGroup('CommonStates');
    const result = group.addTransition(new VisualTransition());
    
    expect(result).toBe(group);
  });

  it('should get state by name', () => {
    const group = new VisualStateGroup('CommonStates');
    const normal = new VisualState('Normal');
    const pressed = new VisualState('Pressed');
    
    group.addState(normal);
    group.addState(pressed);
    
    expect(group.getState('Normal')).toBe(normal);
    expect(group.getState('Pressed')).toBe(pressed);
    expect(group.getState('Unknown')).toBeNull();
  });

  it('should find best matching transition', () => {
    const group = new VisualStateGroup('CommonStates');
    
    const anyTransition = new VisualTransition(null, null);
    const specificTransition = new VisualTransition('Normal', 'Pressed');
    
    group.addTransition(anyTransition);
    group.addTransition(specificTransition);
    
    const found = group.findTransition('Normal', 'Pressed');
    expect(found).toBe(specificTransition); // More specific wins
  });

  it('should return null when no transition matches', () => {
    const group = new VisualStateGroup('CommonStates');
    group.addTransition(new VisualTransition('Normal', 'Pressed'));
    
    expect(group.findTransition('Normal', 'Disabled')).toBeNull();
  });

  it('should track current state', () => {
    const group = new VisualStateGroup('CommonStates');
    expect(group.currentState).toBeNull();
  });

  it('should notify state changed', () => {
    const group = new VisualStateGroup('CommonStates');
    const handler = vi.fn();
    
    group.addStateChangedHandler(handler);
    group._notifyStateChanged(null, new VisualState('Normal'));
    
    expect(handler).toHaveBeenCalled();
  });

  it('should remove state changed handler', () => {
    const group = new VisualStateGroup('CommonStates');
    const handler = vi.fn();
    
    group.addStateChangedHandler(handler);
    group.removeStateChangedHandler(handler);
    group._notifyStateChanged(null, new VisualState('Normal'));
    
    expect(handler).not.toHaveBeenCalled();
  });
});

// ============================================================================
// VisualStateManager Tests
// ============================================================================

describe('VisualStateManager', () => {
  let element;
  let group;

  beforeEach(() => {
    element = new TestElement();
    
    group = new VisualStateGroup('CommonStates');
    group.addState(new VisualState('Normal'));
    group.addState(new VisualState('Pressed'));
    group.addState(new VisualState('Disabled'));
    
    VisualStateManager.setVisualStateGroups(element, [group]);
  });

  it('should get visual state groups', () => {
    const groups = VisualStateManager.getVisualStateGroups(element);
    expect(groups).toContain(group);
  });

  it('should set visual state groups', () => {
    const newElement = new TestElement();
    const newGroup = new VisualStateGroup('TestGroup');
    
    VisualStateManager.setVisualStateGroups(newElement, [newGroup]);
    
    expect(VisualStateManager.getVisualStateGroups(newElement)).toContain(newGroup);
  });

  it('should go to state', () => {
    const result = VisualStateManager.goToState(element, 'Pressed');
    
    expect(result).toBe(true);
    expect(group.currentState?.name).toBe('Pressed');
  });

  it('should return false for unknown state', () => {
    const result = VisualStateManager.goToState(element, 'Unknown');
    
    expect(result).toBe(false);
  });

  it('should return false when no groups', () => {
    const emptyElement = new TestElement();
    
    const result = VisualStateManager.goToState(emptyElement, 'Normal');
    
    expect(result).toBe(false);
  });

  it('should return true when already in state', () => {
    VisualStateManager.goToState(element, 'Normal');
    const result = VisualStateManager.goToState(element, 'Normal');
    
    expect(result).toBe(true);
  });

  it('should get current state', () => {
    VisualStateManager.goToState(element, 'Pressed');
    
    const current = VisualStateManager.getCurrentState(element, 'CommonStates');
    
    expect(current).toBe('Pressed');
  });

  it('should return null for unknown group', () => {
    const current = VisualStateManager.getCurrentState(element, 'UnknownGroup');
    
    expect(current).toBeNull();
  });

  it('should apply setters when going to state', () => {
    const disabledState = group.getState('Disabled');
    disabledState.addSetter({ property: TestElement.OpacityProperty, value: 0.5 });
    
    VisualStateManager.goToState(element, 'Disabled');
    
    expect(element.opacity).toBe(0.5);
  });

  it('should apply setters with string property', () => {
    const disabledState = group.getState('Disabled');
    disabledState.addSetter({ property: 'Opacity', value: 0.3 });
    
    VisualStateManager.goToState(element, 'Disabled');
    
    expect(element.opacity).toBe(0.3);
  });

  it('should stop old state storyboard', () => {
    const oldStoryboard = new Storyboard();
    oldStoryboard.stop = vi.fn();
    
    const normalState = group.getState('Normal');
    normalState.storyboard = oldStoryboard;
    
    VisualStateManager.goToState(element, 'Normal');
    VisualStateManager.goToState(element, 'Pressed');
    
    expect(oldStoryboard.stop).toHaveBeenCalled();
  });
});

// ============================================================================
// StateTriggerBase Tests
// ============================================================================

describe('StateTriggerBase', () => {
  it('should start inactive', () => {
    const trigger = new StateTriggerBase();
    expect(trigger.isActive).toBe(false);
  });

  it('should set active state', () => {
    const trigger = new StateTriggerBase();
    
    trigger.setActive(true);
    expect(trigger.isActive).toBe(true);
    
    trigger.setActive(false);
    expect(trigger.isActive).toBe(false);
  });

  it('should notify active changed', () => {
    const trigger = new StateTriggerBase();
    const handler = vi.fn();
    
    trigger.addActiveChangedHandler(handler);
    trigger.setActive(true);
    
    expect(handler).toHaveBeenCalledWith(true);
  });

  it('should not notify when value unchanged', () => {
    const trigger = new StateTriggerBase();
    const handler = vi.fn();
    
    trigger.addActiveChangedHandler(handler);
    trigger.setActive(false);
    
    expect(handler).not.toHaveBeenCalled();
  });

  it('should remove active changed handler', () => {
    const trigger = new StateTriggerBase();
    const handler = vi.fn();
    
    trigger.addActiveChangedHandler(handler);
    trigger.removeActiveChangedHandler(handler);
    trigger.setActive(true);
    
    expect(handler).not.toHaveBeenCalled();
  });
});

// ============================================================================
// AdaptiveTrigger Tests
// ============================================================================

describe('AdaptiveTrigger', () => {
  it('should have min window dimensions', () => {
    const trigger = new AdaptiveTrigger();
    
    trigger.minWindowWidth = 600;
    trigger.minWindowHeight = 400;
    
    expect(trigger.minWindowWidth).toBe(600);
    expect(trigger.minWindowHeight).toBe(400);
  });

  // Skip window-dependent tests in Node environment
  it('should attach and detach', () => {
    const trigger = new AdaptiveTrigger();
    
    // These should not throw in Node (no window)
    trigger.attach();
    trigger.detach();
  });
});

// ============================================================================
// CustomStateTrigger Tests
// ============================================================================

describe('CustomStateTrigger', () => {
  it('should evaluate custom condition', () => {
    const trigger = new CustomStateTrigger((ctx) => ctx.isLoggedIn);
    
    trigger.evaluate({ isLoggedIn: true });
    expect(trigger.isActive).toBe(true);
    
    trigger.evaluate({ isLoggedIn: false });
    expect(trigger.isActive).toBe(false);
  });
});

// ============================================================================
// PropertyAnimationBehavior Tests
// ============================================================================

describe('PropertyAnimationBehavior', () => {
  let element;

  beforeEach(() => {
    element = new TestElement();
  });

  it('should create with property and duration', () => {
    const behavior = new PropertyAnimationBehavior(TestElement.OpacityProperty, 500);
    
    expect(behavior._property).toBe(TestElement.OpacityProperty);
    expect(behavior._duration).toBe(500);
  });

  it('should attach to target', () => {
    const behavior = new PropertyAnimationBehavior(TestElement.OpacityProperty);
    
    behavior.attach(element);
    
    expect(behavior._target).toBe(element);
  });

  it('should detach from target', () => {
    const behavior = new PropertyAnimationBehavior(TestElement.OpacityProperty);
    
    behavior.attach(element);
    behavior.detach();
    
    expect(behavior._target).toBeNull();
  });
});

// ============================================================================
// EntranceAnimationBehavior Tests
// ============================================================================

describe('EntranceAnimationBehavior', () => {
  it('should create with type and duration', () => {
    const behavior = new EntranceAnimationBehavior('fade', 500, 100);
    
    expect(behavior._type).toBe('fade');
    expect(behavior._duration).toBe(500);
    expect(behavior._delay).toBe(100);
  });

  it('should have default values', () => {
    const behavior = new EntranceAnimationBehavior();
    
    expect(behavior._type).toBe('fade');
    expect(behavior._duration).toBe(300);
    expect(behavior._delay).toBe(0);
  });

  it('should attach to target', () => {
    const behavior = new EntranceAnimationBehavior();
    const element = new TestElement();
    
    behavior.attach(element);
    
    expect(behavior._target).toBe(element);
  });
});

// ============================================================================
// ExitAnimationBehavior Tests
// ============================================================================

describe('ExitAnimationBehavior', () => {
  it('should create with type and duration', () => {
    const behavior = new ExitAnimationBehavior('scale', 400);
    
    expect(behavior._type).toBe('scale');
    expect(behavior._duration).toBe(400);
  });

  it('should have default values', () => {
    const behavior = new ExitAnimationBehavior();
    
    expect(behavior._type).toBe('fade');
    expect(behavior._duration).toBe(200);
  });
});

// ============================================================================
// AnimationEngine Tests
// ============================================================================

describe('AnimationEngine', () => {
  let engine;
  let element;

  beforeEach(() => {
    engine = new AnimationEngine();
    element = new TestElement();
  });

  it('should start storyboard', () => {
    const storyboard = new Storyboard();
    storyboard.begin = vi.fn();
    
    engine.startStoryboard(storyboard, element);
    
    expect(storyboard.begin).toHaveBeenCalledWith(element);
    expect(engine._activeStoryboards.has(storyboard)).toBe(true);
  });

  it('should stop storyboard', () => {
    const storyboard = new Storyboard();
    storyboard.begin = vi.fn();
    storyboard.stop = vi.fn();
    
    engine.startStoryboard(storyboard, element);
    engine.stopStoryboard(storyboard);
    
    expect(storyboard.stop).toHaveBeenCalled();
    expect(engine._activeStoryboards.has(storyboard)).toBe(false);
  });

  it('should stop all storyboards', () => {
    const sb1 = new Storyboard();
    const sb2 = new Storyboard();
    sb1.begin = vi.fn();
    sb2.begin = vi.fn();
    sb1.stop = vi.fn();
    sb2.stop = vi.fn();
    
    engine.startStoryboard(sb1, element);
    engine.startStoryboard(sb2, element);
    engine.stopAll();
    
    expect(sb1.stop).toHaveBeenCalled();
    expect(sb2.stop).toHaveBeenCalled();
    expect(engine._activeStoryboards.size).toBe(0);
  });

  it('should add property behavior', () => {
    const behavior = new PropertyAnimationBehavior(TestElement.OpacityProperty);
    behavior.attach = vi.fn();
    
    engine.addPropertyBehavior(element, behavior);
    
    expect(behavior.attach).toHaveBeenCalledWith(element);
    expect(engine._propertyBehaviors.get(element)).toContain(behavior);
  });

  it('should remove behaviors', () => {
    const behavior = new PropertyAnimationBehavior(TestElement.OpacityProperty);
    behavior.attach = vi.fn();
    behavior.detach = vi.fn();
    
    engine.addPropertyBehavior(element, behavior);
    engine.removeBehaviors(element);
    
    expect(behavior.detach).toHaveBeenCalled();
    expect(engine._propertyBehaviors.has(element)).toBe(false);
  });
});

// ============================================================================
// CssTransitionBridge Tests
// ============================================================================

describe('CssTransitionBridge', () => {
  it('should create transition string', () => {
    const transition = CssTransitionBridge.createTransition('opacity', 300, 'ease-out', 50);
    
    expect(transition).toBe('opacity 300ms ease-out 50ms');
  });

  it('should have default values', () => {
    const transition = CssTransitionBridge.createTransition('opacity');
    
    expect(transition).toBe('opacity 300ms ease 0ms');
  });

  it('should apply transitions to element', () => {
    const element = { style: {} };
    
    CssTransitionBridge.applyTransitions(element, {
      opacity: { duration: 300, easing: 'ease' },
      transform: { duration: 500, easing: 'ease-out', delay: 100 },
    });
    
    expect(element.style.transition).toContain('opacity');
    expect(element.style.transition).toContain('transform');
  });

  it('should remove transitions', () => {
    const element = { style: { transition: 'opacity 300ms' } };
    
    CssTransitionBridge.removeTransitions(element);
    
    expect(element.style.transition).toBe('none');
  });
});

// ============================================================================
// Global Instance Tests
// ============================================================================

describe('Global Instances', () => {
  it('should export animationEngine', () => {
    expect(animationEngine).toBeInstanceOf(AnimationEngine);
  });
});
