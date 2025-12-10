/**
 * Animation Gallery ViewModel
 * Demonstrates various animation capabilities
 */
import { observable, command } from '@jsxaml/runtime';

/**
 * Animation Gallery ViewModel
 */
export class AnimationGalleryViewModel {
  constructor(app) {
    this.app = app;
    
    // Storyboard references
    this.storyboards = new Map();
    
    // Commands
    this.playAllCommand = command(() => this.playAll());
    this.stopAllCommand = command(() => this.stopAll());
    this.resetCommand = command(() => this.reset());
  }
  
  /**
   * Play all animations
   */
  playAll() {
    console.log('Playing all animations');
    
    // Find all storyboards in the visual tree and play them
    if (this.app && this.app.root) {
      this.findAndPlayStoryboards(this.app.root);
    }
  }
  
  /**
   * Stop all animations
   */
  stopAll() {
    console.log('Stopping all animations');
    
    this.storyboards.forEach((storyboard) => {
      if (storyboard.stop) {
        storyboard.stop();
      }
    });
  }
  
  /**
   * Reset all animations to initial state
   */
  reset() {
    console.log('Resetting all animations');
    
    this.storyboards.forEach((storyboard) => {
      if (storyboard.stop) {
        storyboard.stop();
      }
      if (storyboard.seek) {
        storyboard.seek(0);
      }
    });
  }
  
  /**
   * Find and play storyboards in the visual tree
   */
  findAndPlayStoryboards(element) {
    if (!element) return;
    
    // Check for triggers with storyboards
    if (element.triggers) {
      element.triggers.forEach((trigger) => {
        if (trigger.actions) {
          trigger.actions.forEach((action) => {
            if (action.storyboard) {
              this.storyboards.set(action.storyboard.name || `sb-${this.storyboards.size}`, action.storyboard);
              action.storyboard.begin();
            }
          });
        }
      });
    }
    
    // Recurse through children
    if (element.children) {
      element.children.forEach((child) => {
        this.findAndPlayStoryboards(child);
      });
    }
  }
  
  /**
   * Create a custom animation programmatically
   */
  createCustomAnimation(element, property, from, to, duration, easing) {
    return {
      element,
      property,
      from,
      to,
      duration,
      easing,
      startTime: null,
      
      start() {
        this.startTime = performance.now();
        this.animate();
      },
      
      animate() {
        const elapsed = performance.now() - this.startTime;
        const progress = Math.min(elapsed / this.duration, 1);
        const easedProgress = this.applyEasing(progress);
        
        const value = this.from + (this.to - this.from) * easedProgress;
        this.element[this.property] = value;
        
        if (progress < 1) {
          requestAnimationFrame(() => this.animate());
        }
      },
      
      applyEasing(t) {
        switch (this.easing) {
          case 'easeInOut':
            return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
          case 'easeOut':
            return 1 - Math.pow(1 - t, 2);
          case 'easeIn':
            return t * t;
          case 'elastic':
            const c4 = (2 * Math.PI) / 3;
            return t === 0 ? 0 : t === 1 ? 1 : Math.pow(2, -10 * t) * Math.sin((t * 10 - 0.75) * c4) + 1;
          case 'bounce':
            const n1 = 7.5625;
            const d1 = 2.75;
            if (t < 1 / d1) return n1 * t * t;
            if (t < 2 / d1) return n1 * (t -= 1.5 / d1) * t + 0.75;
            if (t < 2.5 / d1) return n1 * (t -= 2.25 / d1) * t + 0.9375;
            return n1 * (t -= 2.625 / d1) * t + 0.984375;
          default:
            return t;
        }
      }
    };
  }
}

/**
 * Easing function implementations
 */
export const EasingFunctions = {
  linear: (t) => t,
  
  easeInQuad: (t) => t * t,
  easeOutQuad: (t) => 1 - (1 - t) * (1 - t),
  easeInOutQuad: (t) => t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2,
  
  easeInCubic: (t) => t * t * t,
  easeOutCubic: (t) => 1 - Math.pow(1 - t, 3),
  easeInOutCubic: (t) => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2,
  
  easeInElastic: (t) => {
    const c4 = (2 * Math.PI) / 3;
    return t === 0 ? 0 : t === 1 ? 1 : -Math.pow(2, 10 * t - 10) * Math.sin((t * 10 - 10.75) * c4);
  },
  
  easeOutElastic: (t) => {
    const c4 = (2 * Math.PI) / 3;
    return t === 0 ? 0 : t === 1 ? 1 : Math.pow(2, -10 * t) * Math.sin((t * 10 - 0.75) * c4) + 1;
  },
  
  easeOutBounce: (t) => {
    const n1 = 7.5625;
    const d1 = 2.75;
    if (t < 1 / d1) return n1 * t * t;
    if (t < 2 / d1) return n1 * (t -= 1.5 / d1) * t + 0.75;
    if (t < 2.5 / d1) return n1 * (t -= 2.25 / d1) * t + 0.9375;
    return n1 * (t -= 2.625 / d1) * t + 0.984375;
  },
  
  easeInBounce: (t) => 1 - EasingFunctions.easeOutBounce(1 - t),
  
  easeInBack: (t) => {
    const c1 = 1.70158;
    const c3 = c1 + 1;
    return c3 * t * t * t - c1 * t * t;
  },
  
  easeOutBack: (t) => {
    const c1 = 1.70158;
    const c3 = c1 + 1;
    return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
  }
};

export default AnimationGalleryViewModel;
