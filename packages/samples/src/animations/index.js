/**
 * Animation Gallery Entry Point
 */
import { mount } from '@jsxaml/runtime';
import AnimationGallery from './AnimationGallery.xaml';
import { AnimationGalleryViewModel } from './AnimationGalleryViewModel.js';

// Mount the app first
const app = mount(AnimationGallery, document.getElementById('app'));

// Create view model with app reference
const viewModel = new AnimationGalleryViewModel(app);

// Set data context
app.dataContext = viewModel;

// Enable hot module replacement
if (import.meta.hot) {
  import.meta.hot.accept('./AnimationGallery.xaml', (newModule) => {
    app.update(newModule.default);
  });
}

export { app, viewModel };
