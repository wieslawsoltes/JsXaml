/**
 * @fileoverview JsXaml Animations and Visual States System
 * Implements storyboards, animations, and visual state management using Web Animations API
 */

import { DependencyProperty, DependencyObject } from './dependency-property.js';

// ============================================================================
// Easing Functions
// ============================================================================

/**
 * Standard easing function names that map to CSS/Web Animations API
 */
export const EasingMode = {
  Linear: 'linear',
  EaseIn: 'ease-in',
  EaseOut: 'ease-out',
  EaseInOut: 'ease-in-out',
};

/**
 * Predefined easing functions
 */
export const Easings = {
  Linear: 'linear',
  // Quadratic
  QuadraticEaseIn: 'cubic-bezier(0.55, 0.085, 0.68, 0.53)',
  QuadraticEaseOut: 'cubic-bezier(0.25, 0.46, 0.45, 0.94)',
  QuadraticEaseInOut: 'cubic-bezier(0.455, 0.03, 0.515, 0.955)',
  // Cubic
  CubicEaseIn: 'cubic-bezier(0.55, 0.055, 0.675, 0.19)',
  CubicEaseOut: 'cubic-bezier(0.215, 0.61, 0.355, 1)',
  CubicEaseInOut: 'cubic-bezier(0.645, 0.045, 0.355, 1)',
  // Quartic
  QuarticEaseIn: 'cubic-bezier(0.895, 0.03, 0.685, 0.22)',
  QuarticEaseOut: 'cubic-bezier(0.165, 0.84, 0.44, 1)',
  QuarticEaseInOut: 'cubic-bezier(0.77, 0, 0.175, 1)',
  // Quintic
  QuinticEaseIn: 'cubic-bezier(0.755, 0.05, 0.855, 0.06)',
  QuinticEaseOut: 'cubic-bezier(0.23, 1, 0.32, 1)',
  QuinticEaseInOut: 'cubic-bezier(0.86, 0, 0.07, 1)',
  // Sine
  SineEaseIn: 'cubic-bezier(0.47, 0, 0.745, 0.715)',
  SineEaseOut: 'cubic-bezier(0.39, 0.575, 0.565, 1)',
  SineEaseInOut: 'cubic-bezier(0.445, 0.05, 0.55, 0.95)',
  // Exponential
  ExponentialEaseIn: 'cubic-bezier(0.95, 0.05, 0.795, 0.035)',
  ExponentialEaseOut: 'cubic-bezier(0.19, 1, 0.22, 1)',
  ExponentialEaseInOut: 'cubic-bezier(1, 0, 0, 1)',
  // Circular
  CircularEaseIn: 'cubic-bezier(0.6, 0.04, 0.98, 0.335)',
  CircularEaseOut: 'cubic-bezier(0.075, 0.82, 0.165, 1)',
  CircularEaseInOut: 'cubic-bezier(0.785, 0.135, 0.15, 0.86)',
  // Back
  BackEaseIn: 'cubic-bezier(0.6, -0.28, 0.735, 0.045)',
  BackEaseOut: 'cubic-bezier(0.175, 0.885, 0.32, 1.275)',
  BackEaseInOut: 'cubic-bezier(0.68, -0.55, 0.265, 1.55)',
  // Elastic (approximations)
  ElasticEaseIn: 'cubic-bezier(0.5, -0.5, 0.75, -0.5)',
  ElasticEaseOut: 'cubic-bezier(0.25, 1.5, 0.5, 1.5)',
  // Bounce (approximation)
  BounceEaseOut: 'cubic-bezier(0.34, 1.56, 0.64, 1)',
};

/**
 * Fill mode for animations
 */
export const FillBehavior = {
  /** Hold the final value after animation completes */
  HoldEnd: 'forwards',
  /** Return to the original value after animation completes */
  Stop: 'none',
};

/**
 * Repeat behavior for animations
 */
export const RepeatBehavior = {
  /** Play once */
  Once: 1,
  /** Play forever */
  Forever: Infinity,
};

// ============================================================================
// Timeline Base Classes
// ============================================================================

/**
 * Clock state
 */
export const ClockState = {
  Active: 'active',
  Filling: 'filling',
  Stopped: 'stopped',
};

/**
 * Base class for all timelines
 */
export class Timeline {
  constructor() {
    /** @type {number} Duration in milliseconds */
    this._duration = 1000;
    /** @type {number} Begin time offset in milliseconds */
    this._beginTime = 0;
    /** @type {number|string} Repeat count or 'forever' */
    this._repeatBehavior = RepeatBehavior.Once;
    /** @type {boolean} Whether to auto-reverse */
    this._autoReverse = false;
    /** @type {number} Speed ratio multiplier */
    this._speedRatio = 1;
    /** @type {string} Fill behavior */
    this._fillBehavior = FillBehavior.HoldEnd;
    /** @type {string} Easing function */
    this._easing = Easings.Linear;
    /** @type {Set<Function>} Completion handlers */
    this._completedHandlers = new Set();
    /** @type {string} Current state */
    this._state = ClockState.Stopped;
    /** @type {Animation|null} Web Animation instance */
    this._webAnimation = null;
  }

  // Properties
  get duration() { return this._duration; }
  set duration(value) { this._duration = value; }

  get beginTime() { return this._beginTime; }
  set beginTime(value) { this._beginTime = value; }

  get repeatBehavior() { return this._repeatBehavior; }
  set repeatBehavior(value) { this._repeatBehavior = value; }

  get autoReverse() { return this._autoReverse; }
  set autoReverse(value) { this._autoReverse = value; }

  get speedRatio() { return this._speedRatio; }
  set speedRatio(value) { this._speedRatio = value; }

  get fillBehavior() { return this._fillBehavior; }
  set fillBehavior(value) { this._fillBehavior = value; }

  get easing() { return this._easing; }
  set easing(value) { this._easing = value; }

  get state() { return this._state; }

  /**
   * Add completion handler
   * @param {Function} handler
   */
  addCompletedHandler(handler) {
    this._completedHandlers.add(handler);
  }

  /**
   * Remove completion handler
   * @param {Function} handler
   */
  removeCompletedHandler(handler) {
    this._completedHandlers.delete(handler);
  }

  /**
   * Notify completion
   */
  _notifyCompleted() {
    for (const handler of this._completedHandlers) {
      handler(this);
    }
  }

  /**
   * Get effective duration including repeats
   * @returns {number}
   */
  getEffectiveDuration() {
    const baseDuration = this._duration * (this._autoReverse ? 2 : 1);
    if (this._repeatBehavior === RepeatBehavior.Forever) {
      return Infinity;
    }
    return baseDuration * this._repeatBehavior;
  }

  /**
   * Create Web Animations API options
   * @returns {KeyframeAnimationOptions}
   */
  _createAnimationOptions() {
    return {
      duration: this._duration / this._speedRatio,
      delay: this._beginTime / this._speedRatio,
      iterations: this._repeatBehavior,
      direction: this._autoReverse ? 'alternate' : 'normal',
      fill: this._fillBehavior,
      easing: this._easing,
    };
  }

  /**
   * Begin the timeline
   * @param {DependencyObject} target
   */
  begin(target) {
    this._state = ClockState.Active;
  }

  /**
   * Pause the timeline
   */
  pause() {
    if (this._webAnimation) {
      this._webAnimation.pause();
    }
  }

  /**
   * Resume the timeline
   */
  resume() {
    if (this._webAnimation) {
      this._webAnimation.play();
    }
  }

  /**
   * Stop the timeline
   */
  stop() {
    if (this._webAnimation) {
      this._webAnimation.cancel();
      this._webAnimation = null;
    }
    this._state = ClockState.Stopped;
  }

  /**
   * Seek to a specific time
   * @param {number} offset - Time offset in milliseconds
   */
  seek(offset) {
    if (this._webAnimation) {
      this._webAnimation.currentTime = offset;
    }
  }

  /**
   * Skip to the end
   */
  skipToFill() {
    if (this._webAnimation) {
      this._webAnimation.finish();
    }
    this._state = ClockState.Filling;
  }
}

// ============================================================================
// Animation Classes
// ============================================================================

/**
 * Base class for property animations
 */
export class AnimationBase extends Timeline {
  constructor() {
    super();
    /** @type {DependencyProperty|string|null} */
    this._targetProperty = null;
    /** @type {string|null} Target name for Storyboard */
    this._targetName = null;
  }

  get targetProperty() { return this._targetProperty; }
  set targetProperty(value) { this._targetProperty = value; }

  get targetName() { return this._targetName; }
  set targetName(value) { this._targetName = value; }

  /**
   * Get the CSS property name for a dependency property
   * @param {DependencyProperty|string} property
   * @returns {string}
   */
  _getCssPropertyName(property) {
    const name = typeof property === 'string' ? property : property.name;
    // Map common XAML properties to CSS properties
    const propertyMap = {
      'Opacity': 'opacity',
      'Width': 'width',
      'Height': 'height',
      'Background': 'background-color',
      'Foreground': 'color',
      'FontSize': 'font-size',
      'Margin': 'margin',
      'Padding': 'padding',
      'BorderThickness': 'border-width',
      'BorderBrush': 'border-color',
      'CornerRadius': 'border-radius',
      'RenderTransform.ScaleX': 'scale-x',
      'RenderTransform.ScaleY': 'scale-y',
      'RenderTransform.Rotation': 'rotate',
      'RenderTransform.TranslateX': 'translate-x',
      'RenderTransform.TranslateY': 'translate-y',
    };
    return propertyMap[name] || name.toLowerCase();
  }
}

/**
 * Animation for double (number) values
 */
export class DoubleAnimation extends AnimationBase {
  constructor() {
    super();
    /** @type {number|null} */
    this._from = null;
    /** @type {number|null} */
    this._to = null;
    /** @type {number|null} */
    this._by = null;
  }

  get from() { return this._from; }
  set from(value) { this._from = value; }

  get to() { return this._to; }
  set to(value) { this._to = value; }

  get by() { return this._by; }
  set by(value) { this._by = value; }

  /**
   * Begin animating on target
   * @param {DependencyObject} target
   */
  begin(target) {
    super.begin(target);
    
    const element = target._domElement || target;
    if (!element || typeof element.animate !== 'function') {
      // Fallback for non-DOM targets
      this._beginManual(target);
      return;
    }

    const cssProperty = this._getCssPropertyName(this._targetProperty);
    const fromValue = this._from ?? this._getCurrentValue(target);
    let toValue = this._to;
    
    if (toValue == null && this._by != null) {
      toValue = fromValue + this._by;
    }

    const keyframes = [
      { [cssProperty]: fromValue },
      { [cssProperty]: toValue },
    ];

    this._webAnimation = element.animate(keyframes, this._createAnimationOptions());
    
    this._webAnimation.onfinish = () => {
      this._state = ClockState.Filling;
      // Apply final value to dependency property
      if (this._fillBehavior === FillBehavior.HoldEnd && target instanceof DependencyObject) {
        const property = this._resolveProperty(target);
        if (property) {
          target.setValue(property, toValue);
        }
      }
      this._notifyCompleted();
    };

    this._webAnimation.oncancel = () => {
      this._state = ClockState.Stopped;
    };
  }

  /**
   * Manual animation for non-DOM targets
   * @param {DependencyObject} target
   */
  _beginManual(target) {
    const property = this._resolveProperty(target);
    if (!property) return;

    const fromValue = this._from ?? target.getValue(property);
    let toValue = this._to;
    
    if (toValue == null && this._by != null) {
      toValue = fromValue + this._by;
    }

    const startTime = performance.now();
    const duration = this._duration / this._speedRatio;

    const animate = (currentTime) => {
      if (this._state !== ClockState.Active) return;

      const elapsed = currentTime - startTime - this._beginTime;
      if (elapsed < 0) {
        requestAnimationFrame(animate);
        return;
      }

      let progress = Math.min(elapsed / duration, 1);
      progress = this._applyEasing(progress);

      const currentValue = fromValue + (toValue - fromValue) * progress;
      target.setValue(property, currentValue);

      if (progress < 1) {
        requestAnimationFrame(animate);
      } else {
        this._state = ClockState.Filling;
        this._notifyCompleted();
      }
    };

    requestAnimationFrame(animate);
  }

  /**
   * Apply easing to progress value
   * @param {number} progress
   * @returns {number}
   */
  _applyEasing(progress) {
    // Simple easing approximations for manual animation
    if (this._easing === Easings.Linear) return progress;
    // For other easings, use a simple quadratic ease
    if (this._easing.includes('ease-in-out')) {
      return progress < 0.5 
        ? 2 * progress * progress 
        : 1 - Math.pow(-2 * progress + 2, 2) / 2;
    }
    if (this._easing.includes('ease-in')) {
      return progress * progress;
    }
    if (this._easing.includes('ease-out')) {
      return 1 - Math.pow(1 - progress, 2);
    }
    return progress;
  }

  /**
   * Get current value from target
   * @param {DependencyObject} target
   * @returns {number}
   */
  _getCurrentValue(target) {
    const property = this._resolveProperty(target);
    if (property && target instanceof DependencyObject) {
      return target.getValue(property) || 0;
    }
    return 0;
  }

  /**
   * Resolve property reference
   * @param {DependencyObject} target
   * @returns {DependencyProperty|null}
   */
  _resolveProperty(target) {
    if (this._targetProperty instanceof DependencyProperty) {
      return this._targetProperty;
    }
    if (typeof this._targetProperty === 'string') {
      return DependencyProperty.findProperty(this._targetProperty, target.constructor);
    }
    return null;
  }
}

/**
 * Animation for color values
 */
export class ColorAnimation extends AnimationBase {
  constructor() {
    super();
    /** @type {string|null} */
    this._from = null;
    /** @type {string|null} */
    this._to = null;
  }

  get from() { return this._from; }
  set from(value) { this._from = value; }

  get to() { return this._to; }
  set to(value) { this._to = value; }

  begin(target) {
    super.begin(target);
    
    const element = target._domElement || target;
    if (!element || typeof element.animate !== 'function') {
      this._beginManual(target);
      return;
    }

    const cssProperty = this._getCssPropertyName(this._targetProperty);
    const fromValue = this._from ?? this._getCurrentValue(target);
    const toValue = this._to;

    const keyframes = [
      { [cssProperty]: fromValue },
      { [cssProperty]: toValue },
    ];

    this._webAnimation = element.animate(keyframes, this._createAnimationOptions());
    
    this._webAnimation.onfinish = () => {
      this._state = ClockState.Filling;
      this._notifyCompleted();
    };
  }

  _beginManual(target) {
    // Color interpolation is complex; for now just set final value
    const property = this._resolveProperty(target);
    if (property && this._to) {
      setTimeout(() => {
        target.setValue(property, this._to);
        this._state = ClockState.Filling;
        this._notifyCompleted();
      }, this._duration + this._beginTime);
    }
  }

  _getCurrentValue(target) {
    const property = this._resolveProperty(target);
    if (property && target instanceof DependencyObject) {
      return target.getValue(property) || 'transparent';
    }
    return 'transparent';
  }

  _resolveProperty(target) {
    if (this._targetProperty instanceof DependencyProperty) {
      return this._targetProperty;
    }
    if (typeof this._targetProperty === 'string') {
      return DependencyProperty.findProperty(this._targetProperty, target.constructor);
    }
    return null;
  }
}

/**
 * Animation for point values (x, y)
 */
export class PointAnimation extends AnimationBase {
  constructor() {
    super();
    /** @type {{x: number, y: number}|null} */
    this._from = null;
    /** @type {{x: number, y: number}|null} */
    this._to = null;
  }

  get from() { return this._from; }
  set from(value) { this._from = value; }

  get to() { return this._to; }
  set to(value) { this._to = value; }

  begin(target) {
    super.begin(target);
    
    const property = this._resolveProperty(target);
    if (!property) return;

    const fromValue = this._from ?? target.getValue(property) ?? { x: 0, y: 0 };
    const toValue = this._to ?? { x: 0, y: 0 };

    const startTime = performance.now();
    const duration = this._duration / this._speedRatio;

    const animate = (currentTime) => {
      if (this._state !== ClockState.Active) return;

      const elapsed = currentTime - startTime - this._beginTime;
      if (elapsed < 0) {
        requestAnimationFrame(animate);
        return;
      }

      let progress = Math.min(elapsed / duration, 1);

      const currentValue = {
        x: fromValue.x + (toValue.x - fromValue.x) * progress,
        y: fromValue.y + (toValue.y - fromValue.y) * progress,
      };
      target.setValue(property, currentValue);

      if (progress < 1) {
        requestAnimationFrame(animate);
      } else {
        this._state = ClockState.Filling;
        this._notifyCompleted();
      }
    };

    requestAnimationFrame(animate);
  }

  _resolveProperty(target) {
    if (this._targetProperty instanceof DependencyProperty) {
      return this._targetProperty;
    }
    if (typeof this._targetProperty === 'string') {
      return DependencyProperty.findProperty(this._targetProperty, target.constructor);
    }
    return null;
  }
}

/**
 * Animation for thickness values (margin, padding)
 */
export class ThicknessAnimation extends AnimationBase {
  constructor() {
    super();
    /** @type {{left: number, top: number, right: number, bottom: number}|null} */
    this._from = null;
    /** @type {{left: number, top: number, right: number, bottom: number}|null} */
    this._to = null;
  }

  get from() { return this._from; }
  set from(value) { this._from = value; }

  get to() { return this._to; }
  set to(value) { this._to = value; }

  begin(target) {
    super.begin(target);
    
    const property = this._resolveProperty(target);
    if (!property) return;

    const fromValue = this._from ?? target.getValue(property) ?? { left: 0, top: 0, right: 0, bottom: 0 };
    const toValue = this._to ?? { left: 0, top: 0, right: 0, bottom: 0 };

    const startTime = performance.now();
    const duration = this._duration / this._speedRatio;

    const animate = (currentTime) => {
      if (this._state !== ClockState.Active) return;

      const elapsed = currentTime - startTime - this._beginTime;
      if (elapsed < 0) {
        requestAnimationFrame(animate);
        return;
      }

      let progress = Math.min(elapsed / duration, 1);

      const currentValue = {
        left: fromValue.left + (toValue.left - fromValue.left) * progress,
        top: fromValue.top + (toValue.top - fromValue.top) * progress,
        right: fromValue.right + (toValue.right - fromValue.right) * progress,
        bottom: fromValue.bottom + (toValue.bottom - fromValue.bottom) * progress,
      };
      target.setValue(property, currentValue);

      if (progress < 1) {
        requestAnimationFrame(animate);
      } else {
        this._state = ClockState.Filling;
        this._notifyCompleted();
      }
    };

    requestAnimationFrame(animate);
  }

  _resolveProperty(target) {
    if (this._targetProperty instanceof DependencyProperty) {
      return this._targetProperty;
    }
    if (typeof this._targetProperty === 'string') {
      return DependencyProperty.findProperty(this._targetProperty, target.constructor);
    }
    return null;
  }
}

/**
 * Discrete animation using keyframes
 */
export class ObjectAnimationUsingKeyFrames extends AnimationBase {
  constructor() {
    super();
    /** @type {KeyFrame[]} */
    this._keyFrames = [];
  }

  get keyFrames() { return this._keyFrames; }

  /**
   * Add a keyframe
   * @param {KeyFrame} keyFrame
   * @returns {ObjectAnimationUsingKeyFrames}
   */
  addKeyFrame(keyFrame) {
    this._keyFrames.push(keyFrame);
    // Sort by time
    this._keyFrames.sort((a, b) => a.keyTime - b.keyTime);
    return this;
  }

  begin(target) {
    super.begin(target);
    
    const property = this._resolveProperty(target);
    if (!property || this._keyFrames.length === 0) return;

    const startTime = performance.now();
    let currentKeyFrameIndex = 0;

    const animate = (currentTime) => {
      if (this._state !== ClockState.Active) return;

      const elapsed = currentTime - startTime - this._beginTime;
      if (elapsed < 0) {
        requestAnimationFrame(animate);
        return;
      }

      // Find the current keyframe
      while (currentKeyFrameIndex < this._keyFrames.length - 1 &&
             elapsed >= this._keyFrames[currentKeyFrameIndex + 1].keyTime) {
        currentKeyFrameIndex++;
      }

      const keyFrame = this._keyFrames[currentKeyFrameIndex];
      target.setValue(property, keyFrame.value);

      if (currentKeyFrameIndex < this._keyFrames.length - 1) {
        requestAnimationFrame(animate);
      } else {
        this._state = ClockState.Filling;
        this._notifyCompleted();
      }
    };

    requestAnimationFrame(animate);
  }

  _resolveProperty(target) {
    if (this._targetProperty instanceof DependencyProperty) {
      return this._targetProperty;
    }
    if (typeof this._targetProperty === 'string') {
      return DependencyProperty.findProperty(this._targetProperty, target.constructor);
    }
    return null;
  }
}

/**
 * Double animation using keyframes
 */
export class DoubleAnimationUsingKeyFrames extends AnimationBase {
  constructor() {
    super();
    /** @type {DoubleKeyFrame[]} */
    this._keyFrames = [];
  }

  get keyFrames() { return this._keyFrames; }

  addKeyFrame(keyFrame) {
    this._keyFrames.push(keyFrame);
    this._keyFrames.sort((a, b) => a.keyTime - b.keyTime);
    return this;
  }

  begin(target) {
    super.begin(target);
    
    const element = target._domElement || target;
    const property = this._resolveProperty(target);
    
    if (!property || this._keyFrames.length === 0) return;

    // Build keyframes for Web Animations API
    if (element && typeof element.animate === 'function') {
      const cssProperty = this._getCssPropertyName(this._targetProperty);
      const totalDuration = this._keyFrames[this._keyFrames.length - 1].keyTime;
      
      const keyframes = this._keyFrames.map(kf => ({
        [cssProperty]: kf.value,
        offset: kf.keyTime / totalDuration,
        easing: kf.easing || this._easing,
      }));

      this._duration = totalDuration;
      this._webAnimation = element.animate(keyframes, this._createAnimationOptions());
      
      this._webAnimation.onfinish = () => {
        this._state = ClockState.Filling;
        this._notifyCompleted();
      };
    } else {
      this._beginManual(target, property);
    }
  }

  _beginManual(target, property) {
    const startTime = performance.now();

    const animate = (currentTime) => {
      if (this._state !== ClockState.Active) return;

      const elapsed = (currentTime - startTime - this._beginTime) * this._speedRatio;
      if (elapsed < 0) {
        requestAnimationFrame(animate);
        return;
      }

      // Find surrounding keyframes and interpolate
      let prevFrame = this._keyFrames[0];
      let nextFrame = this._keyFrames[this._keyFrames.length - 1];
      
      for (let i = 0; i < this._keyFrames.length - 1; i++) {
        if (elapsed >= this._keyFrames[i].keyTime && elapsed < this._keyFrames[i + 1].keyTime) {
          prevFrame = this._keyFrames[i];
          nextFrame = this._keyFrames[i + 1];
          break;
        }
      }

      const segmentDuration = nextFrame.keyTime - prevFrame.keyTime;
      const segmentProgress = segmentDuration > 0 
        ? Math.min((elapsed - prevFrame.keyTime) / segmentDuration, 1)
        : 1;
      
      const value = prevFrame.value + (nextFrame.value - prevFrame.value) * segmentProgress;
      target.setValue(property, value);

      if (elapsed < this._keyFrames[this._keyFrames.length - 1].keyTime) {
        requestAnimationFrame(animate);
      } else {
        target.setValue(property, nextFrame.value);
        this._state = ClockState.Filling;
        this._notifyCompleted();
      }
    };

    requestAnimationFrame(animate);
  }

  _resolveProperty(target) {
    if (this._targetProperty instanceof DependencyProperty) {
      return this._targetProperty;
    }
    if (typeof this._targetProperty === 'string') {
      return DependencyProperty.findProperty(this._targetProperty, target.constructor);
    }
    return null;
  }
}

/**
 * KeyFrame base class
 */
export class KeyFrame {
  /**
   * @param {number} keyTime - Time in milliseconds
   * @param {*} value - Value at this keyframe
   */
  constructor(keyTime, value) {
    this.keyTime = keyTime;
    this.value = value;
    this.easing = null;
  }
}

/**
 * KeyFrame for discrete values
 */
export class DiscreteKeyFrame extends KeyFrame {
  constructor(keyTime, value) {
    super(keyTime, value);
  }
}

/**
 * KeyFrame for double values
 */
export class DoubleKeyFrame extends KeyFrame {
  /**
   * @param {number} keyTime
   * @param {number} value
   * @param {string} [easing]
   */
  constructor(keyTime, value, easing = null) {
    super(keyTime, value);
    this.easing = easing;
  }
}

/**
 * Linear double keyframe
 */
export class LinearDoubleKeyFrame extends DoubleKeyFrame {
  constructor(keyTime, value) {
    super(keyTime, value, Easings.Linear);
  }
}

/**
 * Spline double keyframe
 */
export class SplineDoubleKeyFrame extends DoubleKeyFrame {
  constructor(keyTime, value, spline) {
    super(keyTime, value, spline);
  }
}

/**
 * Easing double keyframe
 */
export class EasingDoubleKeyFrame extends DoubleKeyFrame {
  constructor(keyTime, value, easing) {
    super(keyTime, value, easing);
  }
}

// ============================================================================
// Storyboard
// ============================================================================

/**
 * Storyboard container for multiple animations
 */
export class Storyboard extends Timeline {
  constructor() {
    super();
    /** @type {Timeline[]} */
    this._children = [];
    /** @type {Map<Timeline, DependencyObject>} */
    this._targetMap = new Map();
  }

  get children() { return this._children; }

  /**
   * Add a child timeline
   * @param {Timeline} timeline
   * @returns {Storyboard}
   */
  addChild(timeline) {
    this._children.push(timeline);
    return this;
  }

  /**
   * Remove a child timeline
   * @param {Timeline} timeline
   */
  removeChild(timeline) {
    const index = this._children.indexOf(timeline);
    if (index !== -1) {
      this._children.splice(index, 1);
    }
  }

  /**
   * Set target for a timeline
   * @param {Timeline} timeline
   * @param {DependencyObject} target
   */
  setTarget(timeline, target) {
    this._targetMap.set(timeline, target);
  }

  /**
   * Get target for a timeline
   * @param {Timeline} timeline
   * @returns {DependencyObject|null}
   */
  getTarget(timeline) {
    return this._targetMap.get(timeline) || null;
  }

  /**
   * Begin the storyboard
   * @param {DependencyObject} [defaultTarget] - Default target for animations without explicit target
   */
  begin(defaultTarget = null) {
    super.begin(defaultTarget);
    
    let completedCount = 0;
    const totalCount = this._children.length;

    for (const child of this._children) {
      // Resolve target
      let target = this._targetMap.get(child);
      
      if (!target && child._targetName && defaultTarget) {
        // Look up named element from default target's tree
        target = this._findNamedElement(defaultTarget, child._targetName);
      }
      
      if (!target) {
        target = defaultTarget;
      }

      if (target) {
        // Track completion
        const onComplete = () => {
          completedCount++;
          if (completedCount >= totalCount) {
            this._state = ClockState.Filling;
            this._notifyCompleted();
          }
        };
        child.addCompletedHandler(onComplete);
        child.begin(target);
      }
    }

    if (totalCount === 0) {
      this._state = ClockState.Filling;
      this._notifyCompleted();
    }
  }

  /**
   * Find named element in visual tree
   * @param {DependencyObject} root
   * @param {string} name
   * @returns {DependencyObject|null}
   */
  _findNamedElement(root, name) {
    if (root._name === name) return root;
    
    // Check children
    if (root.children) {
      for (const child of root.children) {
        const found = this._findNamedElement(child, name);
        if (found) return found;
      }
    }
    if (root._child) {
      const found = this._findNamedElement(root._child, name);
      if (found) return found;
    }
    
    return null;
  }

  /**
   * Stop all child animations
   */
  stop() {
    super.stop();
    for (const child of this._children) {
      child.stop();
    }
  }

  /**
   * Pause all child animations
   */
  pause() {
    super.pause();
    for (const child of this._children) {
      child.pause();
    }
  }

  /**
   * Resume all child animations
   */
  resume() {
    super.resume();
    for (const child of this._children) {
      child.resume();
    }
  }

  /**
   * Get effective duration
   * @returns {number}
   */
  getEffectiveDuration() {
    let maxDuration = 0;
    for (const child of this._children) {
      const childDuration = child.beginTime + child.getEffectiveDuration();
      maxDuration = Math.max(maxDuration, childDuration);
    }
    return maxDuration;
  }
}

// Storyboard attached properties
Storyboard.TargetProperty = 'Storyboard.TargetProperty';
Storyboard.TargetName = 'Storyboard.TargetName';

// ============================================================================
// Visual State Manager
// ============================================================================

/**
 * Visual state
 */
export class VisualState {
  /**
   * @param {string} name
   */
  constructor(name) {
    /** @type {string} */
    this.name = name;
    /** @type {Storyboard|null} */
    this.storyboard = null;
    /** @type {Setter[]} */
    this.setters = [];
  }

  /**
   * Set the storyboard for this state
   * @param {Storyboard} storyboard
   * @returns {VisualState}
   */
  setStoryboard(storyboard) {
    this.storyboard = storyboard;
    return this;
  }

  /**
   * Add a setter
   * @param {Object} setter
   * @returns {VisualState}
   */
  addSetter(setter) {
    this.setters.push(setter);
    return this;
  }
}

/**
 * Visual transition between states
 */
export class VisualTransition {
  /**
   * @param {string} [from] - Source state name
   * @param {string} [to] - Destination state name
   */
  constructor(from = null, to = null) {
    /** @type {string|null} */
    this.from = from;
    /** @type {string|null} */
    this.to = to;
    /** @type {Storyboard|null} */
    this.storyboard = null;
    /** @type {number} */
    this.generatedDuration = 0;
    /** @type {string} */
    this.generatedEasing = Easings.Linear;
  }

  /**
   * Set the transition storyboard
   * @param {Storyboard} storyboard
   * @returns {VisualTransition}
   */
  setStoryboard(storyboard) {
    this.storyboard = storyboard;
    return this;
  }

  /**
   * Set generated transition duration
   * @param {number} duration
   * @returns {VisualTransition}
   */
  setGeneratedDuration(duration) {
    this.generatedDuration = duration;
    return this;
  }

  /**
   * Set generated easing
   * @param {string} easing
   * @returns {VisualTransition}
   */
  setGeneratedEasing(easing) {
    this.generatedEasing = easing;
    return this;
  }

  /**
   * Check if this transition matches
   * @param {string|null} fromState
   * @param {string|null} toState
   * @returns {boolean}
   */
  matches(fromState, toState) {
    const fromMatches = this.from === null || this.from === fromState;
    const toMatches = this.to === null || this.to === toState;
    return fromMatches && toMatches;
  }

  /**
   * Get match specificity (higher is more specific)
   * @returns {number}
   */
  getSpecificity() {
    let specificity = 0;
    if (this.from !== null) specificity += 1;
    if (this.to !== null) specificity += 2;
    return specificity;
  }
}

/**
 * Visual state group
 */
export class VisualStateGroup {
  /**
   * @param {string} name
   */
  constructor(name) {
    /** @type {string} */
    this.name = name;
    /** @type {VisualState[]} */
    this.states = [];
    /** @type {VisualTransition[]} */
    this.transitions = [];
    /** @type {VisualState|null} */
    this._currentState = null;
    /** @type {Set<Function>} */
    this._stateChangedHandlers = new Set();
  }

  get currentState() { return this._currentState; }

  /**
   * Add a state
   * @param {VisualState} state
   * @returns {VisualStateGroup}
   */
  addState(state) {
    this.states.push(state);
    return this;
  }

  /**
   * Add a transition
   * @param {VisualTransition} transition
   * @returns {VisualStateGroup}
   */
  addTransition(transition) {
    this.transitions.push(transition);
    return this;
  }

  /**
   * Get state by name
   * @param {string} name
   * @returns {VisualState|null}
   */
  getState(name) {
    return this.states.find(s => s.name === name) || null;
  }

  /**
   * Find best matching transition
   * @param {string|null} fromState
   * @param {string|null} toState
   * @returns {VisualTransition|null}
   */
  findTransition(fromState, toState) {
    const matching = this.transitions.filter(t => t.matches(fromState, toState));
    if (matching.length === 0) return null;
    
    // Sort by specificity (descending) and return the most specific
    matching.sort((a, b) => b.getSpecificity() - a.getSpecificity());
    return matching[0];
  }

  /**
   * Add state changed handler
   * @param {Function} handler
   */
  addStateChangedHandler(handler) {
    this._stateChangedHandlers.add(handler);
  }

  /**
   * Remove state changed handler
   * @param {Function} handler
   */
  removeStateChangedHandler(handler) {
    this._stateChangedHandlers.delete(handler);
  }

  /**
   * Notify state changed
   * @param {VisualState|null} oldState
   * @param {VisualState|null} newState
   */
  _notifyStateChanged(oldState, newState) {
    for (const handler of this._stateChangedHandlers) {
      handler({ group: this, oldState, newState });
    }
  }
}

/**
 * Visual State Manager
 */
export class VisualStateManager {
  /**
   * Go to a visual state
   * @param {DependencyObject} control
   * @param {string} stateName
   * @param {boolean} [useTransitions=true]
   * @returns {boolean}
   */
  static goToState(control, stateName, useTransitions = true) {
    const groups = VisualStateManager.getVisualStateGroups(control);
    if (!groups) return false;

    for (const group of groups) {
      const state = group.getState(stateName);
      if (state) {
        return VisualStateManager._goToStateInGroup(control, group, state, useTransitions);
      }
    }

    return false;
  }

  /**
   * Go to state within a group
   * @param {DependencyObject} control
   * @param {VisualStateGroup} group
   * @param {VisualState} state
   * @param {boolean} useTransitions
   * @returns {boolean}
   */
  static _goToStateInGroup(control, group, state, useTransitions) {
    const oldState = group._currentState;
    
    // If already in this state, do nothing
    if (oldState === state) return true;

    const oldStateName = oldState?.name || null;
    
    // Stop any running animations from old state
    if (oldState?.storyboard) {
      oldState.storyboard.stop();
    }

    // Find transition
    const transition = useTransitions 
      ? group.findTransition(oldStateName, state.name)
      : null;

    // Run transition storyboard
    if (transition?.storyboard) {
      transition.storyboard.begin(control);
    } else if (transition?.generatedDuration > 0 && state.storyboard) {
      // Generate automatic transition
      // For now, just adjust the state storyboard duration
      const tempDuration = state.storyboard._duration;
      state.storyboard._duration = transition.generatedDuration;
      state.storyboard._easing = transition.generatedEasing;
      state.storyboard.begin(control);
      state.storyboard._duration = tempDuration;
    } else if (state.storyboard) {
      // Run state storyboard directly
      state.storyboard.begin(control);
    }

    // Apply setters
    for (const setter of state.setters) {
      if (setter.property && setter.value !== undefined) {
        const property = typeof setter.property === 'string'
          ? DependencyProperty.findProperty(setter.property, control.constructor)
          : setter.property;
        
        if (property) {
          control.setValue(property, setter.value);
        }
      }
    }

    // Update current state
    group._currentState = state;
    group._notifyStateChanged(oldState, state);

    return true;
  }

  /**
   * Get visual state groups from control
   * @param {DependencyObject} control
   * @returns {VisualStateGroup[]|null}
   */
  static getVisualStateGroups(control) {
    return control._visualStateGroups || null;
  }

  /**
   * Set visual state groups on control
   * @param {DependencyObject} control
   * @param {VisualStateGroup[]} groups
   */
  static setVisualStateGroups(control, groups) {
    control._visualStateGroups = groups;
  }

  /**
   * Get current state name for a group
   * @param {DependencyObject} control
   * @param {string} groupName
   * @returns {string|null}
   */
  static getCurrentState(control, groupName) {
    const groups = VisualStateManager.getVisualStateGroups(control);
    if (!groups) return null;

    const group = groups.find(g => g.name === groupName);
    return group?._currentState?.name || null;
  }
}

// ============================================================================
// State Triggers
// ============================================================================

/**
 * Base class for state triggers
 */
export class StateTriggerBase {
  constructor() {
    /** @type {boolean} */
    this._isActive = false;
    /** @type {Set<Function>} */
    this._activeChangedHandlers = new Set();
  }

  get isActive() { return this._isActive; }

  /**
   * Set active state
   * @param {boolean} value
   */
  setActive(value) {
    if (this._isActive !== value) {
      this._isActive = value;
      this._notifyActiveChanged();
    }
  }

  /**
   * Add active changed handler
   * @param {Function} handler
   */
  addActiveChangedHandler(handler) {
    this._activeChangedHandlers.add(handler);
  }

  /**
   * Remove active changed handler
   * @param {Function} handler
   */
  removeActiveChangedHandler(handler) {
    this._activeChangedHandlers.delete(handler);
  }

  _notifyActiveChanged() {
    for (const handler of this._activeChangedHandlers) {
      handler(this._isActive);
    }
  }
}

/**
 * Trigger based on adaptive conditions
 */
export class AdaptiveTrigger extends StateTriggerBase {
  constructor() {
    super();
    /** @type {number} */
    this._minWindowWidth = 0;
    /** @type {number} */
    this._minWindowHeight = 0;
    /** @type {Function|null} */
    this._resizeHandler = null;
  }

  get minWindowWidth() { return this._minWindowWidth; }
  set minWindowWidth(value) {
    this._minWindowWidth = value;
    this._evaluate();
  }

  get minWindowHeight() { return this._minWindowHeight; }
  set minWindowHeight(value) {
    this._minWindowHeight = value;
    this._evaluate();
  }

  /**
   * Attach to window
   */
  attach() {
    if (typeof window !== 'undefined') {
      this._resizeHandler = () => this._evaluate();
      window.addEventListener('resize', this._resizeHandler);
      this._evaluate();
    }
  }

  /**
   * Detach from window
   */
  detach() {
    if (this._resizeHandler && typeof window !== 'undefined') {
      window.removeEventListener('resize', this._resizeHandler);
      this._resizeHandler = null;
    }
  }

  /**
   * Evaluate trigger condition
   */
  _evaluate() {
    if (typeof window === 'undefined') return;
    
    const width = window.innerWidth;
    const height = window.innerHeight;
    
    const isActive = width >= this._minWindowWidth && height >= this._minWindowHeight;
    this.setActive(isActive);
  }
}

/**
 * Custom state trigger with evaluation function
 */
export class CustomStateTrigger extends StateTriggerBase {
  /**
   * @param {Function} evaluator - Function that returns boolean
   */
  constructor(evaluator) {
    super();
    this._evaluator = evaluator;
  }

  /**
   * Evaluate the trigger
   * @param {*} context
   */
  evaluate(context) {
    const isActive = this._evaluator(context);
    this.setActive(isActive);
  }
}

// ============================================================================
// Attached Behaviors
// ============================================================================

/**
 * Behavior that animates property changes
 */
export class PropertyAnimationBehavior {
  /**
   * @param {DependencyProperty|string} property
   * @param {number} duration
   * @param {string} [easing]
   */
  constructor(property, duration = 300, easing = Easings.CubicEaseOut) {
    this._property = property;
    this._duration = duration;
    this._easing = easing;
    /** @type {DependencyObject|null} */
    this._target = null;
    /** @type {Function|null} */
    this._changeHandler = null;
    /** @type {DoubleAnimation|null} */
    this._currentAnimation = null;
  }

  /**
   * Attach to a target
   * @param {DependencyObject} target
   */
  attach(target) {
    this._target = target;
    
    this._changeHandler = (args) => {
      const propName = typeof this._property === 'string' 
        ? this._property 
        : this._property.name;
      
      if (args.property?.name === propName || args.property === this._property) {
        this._animateChange(args.oldValue, args.newValue);
      }
    };
    
    target.addPropertyChangedHandler(this._changeHandler);
  }

  /**
   * Detach from target
   */
  detach() {
    if (this._target && this._changeHandler) {
      this._target.removePropertyChangedHandler(this._changeHandler);
    }
    this._target = null;
    this._changeHandler = null;
    
    if (this._currentAnimation) {
      this._currentAnimation.stop();
      this._currentAnimation = null;
    }
  }

  /**
   * Animate property change
   * @param {number} oldValue
   * @param {number} newValue
   */
  _animateChange(oldValue, newValue) {
    if (this._currentAnimation) {
      this._currentAnimation.stop();
    }

    this._currentAnimation = new DoubleAnimation();
    this._currentAnimation.targetProperty = this._property;
    this._currentAnimation.from = oldValue;
    this._currentAnimation.to = newValue;
    this._currentAnimation.duration = this._duration;
    this._currentAnimation.easing = this._easing;
    
    this._currentAnimation.begin(this._target);
  }
}

/**
 * Behavior that adds entrance animation
 */
export class EntranceAnimationBehavior {
  /**
   * @param {string} type - Animation type: 'fade', 'slide', 'scale', 'slideUp', 'slideDown'
   * @param {number} duration
   * @param {number} delay
   */
  constructor(type = 'fade', duration = 300, delay = 0) {
    this._type = type;
    this._duration = duration;
    this._delay = delay;
    /** @type {DependencyObject|null} */
    this._target = null;
  }

  /**
   * Attach and trigger animation
   * @param {DependencyObject} target
   */
  attach(target) {
    this._target = target;
    this._playEntrance();
  }

  /**
   * Play entrance animation
   */
  _playEntrance() {
    const element = this._target?._domElement;
    if (!element || typeof element.animate !== 'function') return;

    let keyframes;
    switch (this._type) {
      case 'fade':
        keyframes = [
          { opacity: 0 },
          { opacity: 1 },
        ];
        break;
      case 'scale':
        keyframes = [
          { transform: 'scale(0.8)', opacity: 0 },
          { transform: 'scale(1)', opacity: 1 },
        ];
        break;
      case 'slideUp':
        keyframes = [
          { transform: 'translateY(20px)', opacity: 0 },
          { transform: 'translateY(0)', opacity: 1 },
        ];
        break;
      case 'slideDown':
        keyframes = [
          { transform: 'translateY(-20px)', opacity: 0 },
          { transform: 'translateY(0)', opacity: 1 },
        ];
        break;
      case 'slideLeft':
        keyframes = [
          { transform: 'translateX(20px)', opacity: 0 },
          { transform: 'translateX(0)', opacity: 1 },
        ];
        break;
      case 'slideRight':
        keyframes = [
          { transform: 'translateX(-20px)', opacity: 0 },
          { transform: 'translateX(0)', opacity: 1 },
        ];
        break;
      default:
        keyframes = [
          { opacity: 0 },
          { opacity: 1 },
        ];
    }

    element.animate(keyframes, {
      duration: this._duration,
      delay: this._delay,
      easing: Easings.CubicEaseOut,
      fill: 'backwards',
    });
  }

  detach() {
    this._target = null;
  }
}

/**
 * Behavior that adds exit animation with callback
 */
export class ExitAnimationBehavior {
  /**
   * @param {string} type
   * @param {number} duration
   */
  constructor(type = 'fade', duration = 200) {
    this._type = type;
    this._duration = duration;
    /** @type {DependencyObject|null} */
    this._target = null;
  }

  attach(target) {
    this._target = target;
  }

  /**
   * Play exit animation
   * @returns {Promise<void>}
   */
  async playExit() {
    const element = this._target?._domElement;
    if (!element || typeof element.animate !== 'function') return;

    let keyframes;
    switch (this._type) {
      case 'fade':
        keyframes = [
          { opacity: 1 },
          { opacity: 0 },
        ];
        break;
      case 'scale':
        keyframes = [
          { transform: 'scale(1)', opacity: 1 },
          { transform: 'scale(0.8)', opacity: 0 },
        ];
        break;
      case 'slideUp':
        keyframes = [
          { transform: 'translateY(0)', opacity: 1 },
          { transform: 'translateY(-20px)', opacity: 0 },
        ];
        break;
      case 'slideDown':
        keyframes = [
          { transform: 'translateY(0)', opacity: 1 },
          { transform: 'translateY(20px)', opacity: 0 },
        ];
        break;
      default:
        keyframes = [
          { opacity: 1 },
          { opacity: 0 },
        ];
    }

    const animation = element.animate(keyframes, {
      duration: this._duration,
      easing: Easings.CubicEaseIn,
      fill: 'forwards',
    });

    return new Promise(resolve => {
      animation.onfinish = resolve;
    });
  }

  detach() {
    this._target = null;
  }
}

// ============================================================================
// Animation Engine
// ============================================================================

/**
 * Global animation engine for managing animations
 */
export class AnimationEngine {
  constructor() {
    /** @type {Set<Storyboard>} */
    this._activeStoryboards = new Set();
    /** @type {Map<DependencyObject, PropertyAnimationBehavior[]>} */
    this._propertyBehaviors = new Map();
  }

  /**
   * Register and start a storyboard
   * @param {Storyboard} storyboard
   * @param {DependencyObject} target
   */
  startStoryboard(storyboard, target) {
    this._activeStoryboards.add(storyboard);
    
    storyboard.addCompletedHandler(() => {
      this._activeStoryboards.delete(storyboard);
    });
    
    storyboard.begin(target);
  }

  /**
   * Stop a storyboard
   * @param {Storyboard} storyboard
   */
  stopStoryboard(storyboard) {
    storyboard.stop();
    this._activeStoryboards.delete(storyboard);
  }

  /**
   * Stop all storyboards
   */
  stopAll() {
    for (const storyboard of this._activeStoryboards) {
      storyboard.stop();
    }
    this._activeStoryboards.clear();
  }

  /**
   * Add property animation behavior
   * @param {DependencyObject} target
   * @param {PropertyAnimationBehavior} behavior
   */
  addPropertyBehavior(target, behavior) {
    if (!this._propertyBehaviors.has(target)) {
      this._propertyBehaviors.set(target, []);
    }
    this._propertyBehaviors.get(target).push(behavior);
    behavior.attach(target);
  }

  /**
   * Remove all behaviors from target
   * @param {DependencyObject} target
   */
  removeBehaviors(target) {
    const behaviors = this._propertyBehaviors.get(target);
    if (behaviors) {
      for (const behavior of behaviors) {
        behavior.detach();
      }
      this._propertyBehaviors.delete(target);
    }
  }
}

/** Global animation engine instance */
export const animationEngine = new AnimationEngine();

// ============================================================================
// CSS Transition Bridge
// ============================================================================

/**
 * Helper to generate CSS transition rules for elements
 */
export class CssTransitionBridge {
  /**
   * Apply CSS transitions to an element
   * @param {HTMLElement} element
   * @param {Object} config - Transition configuration
   */
  static applyTransitions(element, config) {
    const transitions = [];
    
    for (const [property, options] of Object.entries(config)) {
      const duration = options.duration || 300;
      const easing = options.easing || 'ease';
      const delay = options.delay || 0;
      
      transitions.push(`${property} ${duration}ms ${easing} ${delay}ms`);
    }
    
    element.style.transition = transitions.join(', ');
  }

  /**
   * Remove CSS transitions from an element
   * @param {HTMLElement} element
   */
  static removeTransitions(element) {
    element.style.transition = 'none';
  }

  /**
   * Create a CSS transition string
   * @param {string} property
   * @param {number} duration
   * @param {string} easing
   * @param {number} delay
   * @returns {string}
   */
  static createTransition(property, duration = 300, easing = 'ease', delay = 0) {
    return `${property} ${duration}ms ${easing} ${delay}ms`;
  }
}
