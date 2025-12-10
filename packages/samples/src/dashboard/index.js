/**
 * Dashboard App Entry Point
 */
import { mount } from '@jsxaml/runtime';
import Dashboard from './Dashboard.xaml';
import { DashboardViewModel } from './DashboardViewModel.js';

// Create view model
const viewModel = new DashboardViewModel();

// Mount the app
const app = mount(Dashboard, document.getElementById('app'), {
  dataContext: viewModel
});

// Simulate real-time updates
setInterval(() => {
  viewModel.refreshData();
}, 30000); // Update every 30 seconds

// Enable hot module replacement
if (import.meta.hot) {
  import.meta.hot.accept('./Dashboard.xaml', (newModule) => {
    app.update(newModule.default);
  });
}

export { app, viewModel };
