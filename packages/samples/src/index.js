/**
 * JsXaml Samples Entry Point
 * 
 * Demonstrates importing .xaml files and rendering them to the DOM.
 * Use URL parameters to switch between samples: ?sample=todo, ?sample=dashboard, etc.
 */

import { renderToDom } from './renderer.js';

// Sample definitions
const samples = {
  main: {
    title: 'Main Window',
    description: 'Basic XAML rendering demo with StackPanel, TextBlock, and Button components.',
    load: async () => {
      const module = await import('./MainWindow.xaml');
      return { type: 'xaml', module };
    }
  },
  todo: {
    title: 'Todo App',
    description: 'A complete todo application demonstrating data binding, commands, and observable collections.',
    load: async () => {
      const xaml = await import('./todo/TodoApp.xaml');
      const { TodoViewModel } = await import('./todo/TodoViewModel.js');
      return { type: 'app', xaml, ViewModel: TodoViewModel };
    }
  },
  dashboard: {
    title: 'Dashboard',
    description: 'Enterprise dashboard with metrics, charts, data grids, and navigation.',
    load: async () => {
      const xaml = await import('./dashboard/Dashboard.xaml');
      const { DashboardViewModel } = await import('./dashboard/DashboardViewModel.js');
      return { type: 'app', xaml, ViewModel: DashboardViewModel };
    }
  },
  theming: {
    title: 'Theming Demo',
    description: 'Dynamic theme switching with light, dark, and high-contrast themes using resource dictionaries.',
    load: async () => {
      const xaml = await import('./theming/ThemingDemo.xaml');
      const { ThemingViewModel } = await import('./theming/ThemingViewModel.js');
      return { type: 'app', xaml, ViewModel: ThemingViewModel };
    }
  },
  virtualization: {
    title: 'List Virtualization',
    description: 'Efficiently rendering large datasets (100K+ items) with virtualized panels.',
    load: async () => {
      const xaml = await import('./virtualization/VirtualizationDemo.xaml');
      const { VirtualizationViewModel } = await import('./virtualization/VirtualizationViewModel.js');
      return { type: 'app', xaml, ViewModel: VirtualizationViewModel };
    }
  },
  animations: {
    title: 'Animation Gallery',
    description: 'Showcase of animations: opacity, translation, scale, rotation, color, easing functions, and visual states.',
    load: async () => {
      const xaml = await import('./animations/AnimationGallery.xaml');
      const { AnimationGalleryViewModel } = await import('./animations/AnimationGalleryViewModel.js');
      return { type: 'app', xaml, ViewModel: AnimationGalleryViewModel };
    }
  }
};

// Get current sample from URL
function getCurrentSample() {
  const params = new URLSearchParams(window.location.search);
  const sample = params.get('sample') || 'main';
  return samples[sample] ? sample : 'main';
}

// Update navigation active state
function updateNav(sampleName) {
  document.querySelectorAll('nav a').forEach(link => {
    link.classList.remove('active');
  });
  const activeLink = document.getElementById(`nav-${sampleName}`);
  if (activeLink) {
    activeLink.classList.add('active');
  }
}

// Update sample info
function updateInfo(sample) {
  document.getElementById('sample-title').textContent = sample.title;
  document.getElementById('sample-description').textContent = sample.description;
}

// Main entry point
async function main() {
  const sampleName = getCurrentSample();
  const sample = samples[sampleName];
  const appElement = document.getElementById('app');
  
  updateNav(sampleName);
  updateInfo(sample);
  
  try {
    appElement.innerHTML = '<p style="color: #64748b; padding: 20px;">Loading sample...</p>';
    
    const loaded = await sample.load();
    appElement.innerHTML = '';
    
    if (loaded.type === 'xaml') {
      const virtualTree = loaded.module.render();
      renderToDom(virtualTree, appElement);
    } else if (loaded.type === 'app') {
      const virtualTree = loaded.xaml.render();
      const viewModel = new loaded.ViewModel();
      renderToDom(virtualTree, appElement, viewModel);
    }
  } catch (error) {
    console.error('Failed to load sample:', error);
    appElement.innerHTML = `
      <div style="padding: 20px; background: #fef2f2; border: 1px solid #fecaca; border-radius: 8px;">
        <p style="color: #dc2626; font-weight: 500; margin-bottom: 8px;">Failed to load sample</p>
        <p style="color: #7f1d1d; font-size: 14px;">${error.message}</p>
        <pre style="color: #64748b; font-size: 12px; margin-top: 12px; overflow: auto;">${error.stack}</pre>
      </div>
    `;
  }
}

// Run on load
main();

// Export for module usage
export { samples, getCurrentSample };
