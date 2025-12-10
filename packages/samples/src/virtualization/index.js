/**
 * Virtualization Demo Entry Point
 */
import { mount } from '@jsxaml/runtime';
import VirtualizationDemo from './VirtualizationDemo.xaml';
import { VirtualizationViewModel } from './VirtualizationViewModel.js';

// Create view model
const viewModel = new VirtualizationViewModel();

// Mount the app
const app = mount(VirtualizationDemo, document.getElementById('app'), {
  dataContext: viewModel
});

// Enable hot module replacement
if (import.meta.hot) {
  import.meta.hot.accept('./VirtualizationDemo.xaml', (newModule) => {
    app.update(newModule.default);
  });
}

export { app, viewModel };
