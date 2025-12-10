/**
 * Theming Demo Entry Point
 */
import { mount } from '@jsxaml/runtime';
import ThemingDemo from './ThemingDemo.xaml';
import { ThemingViewModel } from './ThemingViewModel.js';

// Mount the app first
const app = mount(ThemingDemo, document.getElementById('app'));

// Create view model with app reference
const viewModel = new ThemingViewModel(app);

// Set data context
app.dataContext = viewModel;

// Load saved theme preference
viewModel.loadSavedTheme();

// Enable hot module replacement
if (import.meta.hot) {
  import.meta.hot.accept('./ThemingDemo.xaml', (newModule) => {
    app.update(newModule.default);
  });
}

export { app, viewModel };
