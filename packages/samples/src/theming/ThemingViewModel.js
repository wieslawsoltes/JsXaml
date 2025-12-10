/**
 * Theming Demo ViewModel
 * Demonstrates dynamic theme switching with resource dictionaries
 */
import { observable, command } from '@jsxaml/runtime';

/**
 * Theme definitions
 */
export const themes = {
  Light: {
    BackgroundColor: '#ffffff',
    SurfaceColor: '#f8fafc',
    TextColor: '#1e293b',
    TextSecondaryColor: '#64748b',
    PrimaryColor: '#3b82f6',
    PrimaryHoverColor: '#2563eb',
    BorderColor: '#e2e8f0',
    AccentColor: '#8b5cf6'
  },
  Dark: {
    BackgroundColor: '#0f172a',
    SurfaceColor: '#1e293b',
    TextColor: '#f1f5f9',
    TextSecondaryColor: '#94a3b8',
    PrimaryColor: '#60a5fa',
    PrimaryHoverColor: '#93c5fd',
    BorderColor: '#334155',
    AccentColor: '#a78bfa'
  },
  'High Contrast': {
    BackgroundColor: '#000000',
    SurfaceColor: '#1a1a1a',
    TextColor: '#ffffff',
    TextSecondaryColor: '#ffff00',
    PrimaryColor: '#00ffff',
    PrimaryHoverColor: '#ffffff',
    BorderColor: '#ffffff',
    AccentColor: '#ff00ff'
  }
};

/**
 * Theming Demo ViewModel
 */
export class ThemingViewModel {
  constructor(app) {
    this.app = app;
    this.selectedTheme = observable('Light');
    
    // Apply initial theme
    this.applyTheme('Light');
  }
  
  get SelectedTheme() {
    return this.selectedTheme.value;
  }
  
  set SelectedTheme(value) {
    this.selectedTheme.value = value;
    this.applyTheme(value);
  }
  
  /**
   * Apply theme to the application
   * @param {string} themeName - Name of the theme
   */
  applyTheme(themeName) {
    const theme = themes[themeName];
    if (!theme) {
      console.warn(`Theme not found: ${themeName}`);
      return;
    }
    
    // Update application resources
    if (this.app && this.app.resources) {
      Object.entries(theme).forEach(([key, value]) => {
        this.app.resources.set(key, value);
      });
    }
    
    // Also update CSS custom properties for web integration
    const root = document.documentElement;
    Object.entries(theme).forEach(([key, value]) => {
      const cssVar = `--${key.replace(/([A-Z])/g, '-$1').toLowerCase()}`;
      root.style.setProperty(cssVar, value);
    });
    
    // Persist preference
    localStorage.setItem('jsxaml-theme', themeName);
    
    console.log(`Applied theme: ${themeName}`);
  }
  
  /**
   * Load saved theme preference
   */
  loadSavedTheme() {
    const saved = localStorage.getItem('jsxaml-theme');
    if (saved && themes[saved]) {
      this.SelectedTheme = saved;
    }
  }
  
  /**
   * Toggle between light and dark themes
   */
  toggleTheme() {
    const current = this.selectedTheme.value;
    this.SelectedTheme = current === 'Light' ? 'Dark' : 'Light';
  }
  
  /**
   * Get all available theme names
   */
  get AvailableThemes() {
    return Object.keys(themes);
  }
}

export default ThemingViewModel;
