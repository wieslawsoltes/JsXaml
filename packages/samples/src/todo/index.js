/**
 * Todo App Entry Point
 */
import { mount } from '@jsxaml/runtime';
import TodoApp from './TodoApp.xaml';
import { TodoViewModel } from './TodoViewModel.js';

// Create view model
const viewModel = new TodoViewModel();

// Mount the app
const app = mount(TodoApp, document.getElementById('app'), {
  dataContext: viewModel
});

// Enable hot module replacement
if (import.meta.hot) {
  import.meta.hot.accept('./TodoApp.xaml', (newModule) => {
    app.update(newModule.default);
  });
}

export { app, viewModel };
