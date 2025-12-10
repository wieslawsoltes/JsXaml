# Hosting Guide

JsXaml applications can be hosted in various ways, from simple static sites to full server-side rendering with hydration.

## Basic Mounting

### Simple Mount

```javascript
import { mount } from '@jsxaml/runtime';
import App from './App.xaml';

// Mount to DOM element
mount(App, document.getElementById('app'));
```

### With Configuration

```javascript
import { mount } from '@jsxaml/runtime';
import App from './App.xaml';

mount(App, document.getElementById('app'), {
  // Initial data context
  dataContext: {
    user: await fetchUser(),
    config: await fetchConfig()
  },
  
  // Theme
  theme: 'dark',
  
  // Resources
  resources: {
    ApiUrl: 'https://api.example.com',
    Version: '1.0.0'
  },
  
  // Error handling
  onError: (error) => {
    console.error('Application error:', error);
    showErrorUI();
  }
});
```

## HTML Setup

### Minimal HTML

```html
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>My JsXaml App</title>
</head>
<body>
    <div id="app"></div>
    <script type="module" src="/src/index.js"></script>
</body>
</html>
```

### With Loading State

```html
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>My JsXaml App</title>
    <style>
        .loading {
            display: flex;
            justify-content: center;
            align-items: center;
            height: 100vh;
            font-family: system-ui;
        }
        .loading.hidden { display: none; }
    </style>
</head>
<body>
    <div id="loading" class="loading">
        <span>Loading...</span>
    </div>
    <div id="app"></div>
    <script type="module">
        import { mount } from '@jsxaml/runtime';
        import App from './App.xaml';
        
        mount(App, document.getElementById('app'));
        document.getElementById('loading').classList.add('hidden');
    </script>
</body>
</html>
```

## Routing

### Setting Up Routes

```javascript
import { Router, mount } from '@jsxaml/runtime';
import App from './App.xaml';

const router = new Router({
  routes: [
    { path: '/', component: () => import('./pages/Home.xaml') },
    { path: '/about', component: () => import('./pages/About.xaml') },
    { path: '/users', component: () => import('./pages/Users.xaml') },
    { path: '/users/:id', component: () => import('./pages/UserDetail.xaml') },
    { path: '/settings/*', component: () => import('./pages/Settings.xaml') },
    { path: '*', component: () => import('./pages/NotFound.xaml') }
  ],
  
  // History mode (default: 'history')
  mode: 'history',  // or 'hash'
  
  // Base path
  base: '/app'
});

mount(App, document.getElementById('app'), { router });
```

### Route Parameters

```xml
<!-- UserDetail.xaml -->
<StackPanel DataContext="{Binding Route}">
    <TextBlock Text="{Binding Params.id, StringFormat='User ID: {0}'}" />
</StackPanel>
```

```javascript
class UserDetailViewModel {
  constructor(route) {
    this.userId = route.params.id;
    this.loadUser(this.userId);
  }
}
```

### Navigation

```xml
<!-- In XAML -->
<StackPanel>
    <HyperlinkButton NavigateTo="/" Content="Home" />
    <HyperlinkButton NavigateTo="/about" Content="About" />
    <HyperlinkButton NavigateTo="{Binding UserProfileUrl}" Content="Profile" />
</StackPanel>
```

```javascript
// In code
import { navigate, router } from '@jsxaml/runtime';

// Navigate programmatically
navigate('/users/123');

// With state
navigate('/checkout', { state: { items: cartItems } });

// Replace (no history entry)
navigate('/login', { replace: true });

// Go back/forward
router.back();
router.forward();
router.go(-2);

// Current route
const currentPath = router.currentRoute.path;
const params = router.currentRoute.params;
const query = router.currentRoute.query;
```

### Route Guards

```javascript
const router = new Router({
  routes: [...],
  
  guards: {
    // Before navigation
    beforeEach: async (to, from) => {
      // Check authentication
      if (to.meta.requiresAuth && !isAuthenticated()) {
        return '/login';  // Redirect
      }
      return true;  // Continue
    },
    
    // After navigation
    afterEach: (to, from) => {
      // Track analytics
      analytics.pageView(to.path);
    }
  }
});

// Route-specific guards
const routes = [
  {
    path: '/admin',
    component: () => import('./pages/Admin.xaml'),
    meta: { requiresAuth: true, requiresAdmin: true },
    beforeEnter: async (to, from) => {
      if (!isAdmin()) {
        return '/unauthorized';
      }
    }
  }
];
```

### Nested Routes

```javascript
const routes = [
  {
    path: '/dashboard',
    component: () => import('./pages/Dashboard.xaml'),
    children: [
      { path: '', component: () => import('./pages/DashboardHome.xaml') },
      { path: 'analytics', component: () => import('./pages/Analytics.xaml') },
      { path: 'reports', component: () => import('./pages/Reports.xaml') }
    ]
  }
];
```

```xml
<!-- Dashboard.xaml -->
<Grid RowDefinitions="Auto,*">
    <Menu Grid.Row="0">
        <MenuItem Header="Home" NavigateTo="/dashboard" />
        <MenuItem Header="Analytics" NavigateTo="/dashboard/analytics" />
        <MenuItem Header="Reports" NavigateTo="/dashboard/reports" />
    </Menu>
    
    <!-- Child route renders here -->
    <RouterOutlet Grid.Row="1" />
</Grid>
```

## Lazy Loading

### Route-Based Lazy Loading

```javascript
const routes = [
  // Lazy-loaded routes
  { path: '/heavy', component: () => import('./pages/HeavyPage.xaml') },
  
  // Eager-loaded routes
  { path: '/', component: HomePage }
];
```

### Component Lazy Loading

```xml
<LazyLoad Source="./components/HeavyChart.xaml">
    <LazyLoad.Placeholder>
        <TextBlock Text="Loading chart..." />
    </LazyLoad.Placeholder>
</LazyLoad>
```

### Namespace Lazy Loading

```javascript
import { registerLazyNamespace } from '@jsxaml/runtime';

// Register namespace that loads on demand
registerLazyNamespace('charts', () => import('./charts/index.js'));
```

```xml
<!-- Uses lazy-loaded namespace -->
<charts:BarChart Data="{Binding ChartData}" />
```

## Static Prerendering

### Build-Time Rendering

```javascript
// prerender.js
import { prerender } from '@jsxaml/compiler';

await prerender({
  routes: ['/', '/about', '/contact'],
  outDir: './dist',
  template: './index.html',
  
  // Data for each route
  getData: async (route) => {
    if (route === '/') {
      return { featured: await fetchFeatured() };
    }
    return {};
  }
});
```

### Generated HTML

```html
<!-- dist/index.html -->
<!DOCTYPE html>
<html>
<head>
    <title>My App</title>
</head>
<body>
    <div id="app">
        <!-- Prerendered content with data-id markers -->
        <div data-jsxaml-id="root" class="stack-panel">
            <h1 data-jsxaml-id="title">Welcome</h1>
            <p data-jsxaml-id="desc">This content is prerendered</p>
        </div>
    </div>
    <script type="module" src="/assets/app.js"></script>
</body>
</html>
```

## Hydration

### Automatic Hydration

```javascript
import { hydrate } from '@jsxaml/runtime';
import App from './App.xaml';

// Hydrate prerendered content
hydrate(App, document.getElementById('app'));
```

### Partial Hydration

```xml
<!-- Static content (no hydration) -->
<TextBlock Text="This is static" jsxaml:Hydrate="False" />

<!-- Interactive content (hydrated) -->
<Button Content="Click Me" jsxaml:Hydrate="True" />
```

### Progressive Hydration

```javascript
import { hydrateProgressive } from '@jsxaml/runtime';

hydrateProgressive(App, document.getElementById('app'), {
  // Hydrate on visibility
  strategy: 'visible',
  
  // Or on interaction
  // strategy: 'interaction',
  
  // Or on idle
  // strategy: 'idle',
  
  // Priority components (hydrate first)
  priority: ['Header', 'Navigation']
});
```

## Build Configuration

### Vite Configuration

```javascript
// vite.config.js
import { defineConfig } from 'vite';
import { jsxamlPlugin } from '@jsxaml/compiler/vite';

export default defineConfig({
  plugins: [
    jsxamlPlugin({
      // Include source maps
      sourceMaps: true,
      
      // Compile-time optimizations
      optimize: true,
      
      // Generate types
      generateTypes: true
    })
  ],
  
  build: {
    // Code splitting
    rollupOptions: {
      output: {
        manualChunks: {
          'vendor': ['@jsxaml/runtime'],
          'charts': ['./src/charts/index.js']
        }
      }
    }
  }
});
```

### Asset Pipeline

```javascript
// Generated output structure
dist/
├── index.html
├── assets/
│   ├── app.js           # Main bundle
│   ├── app.css          # Compiled styles
│   ├── vendor.js        # Vendor chunk
│   ├── charts.js        # Lazy-loaded chunk
│   └── images/
└── prerendered/
    ├── index.html       # Prerendered home
    ├── about.html       # Prerendered about
    └── contact.html     # Prerendered contact
```

## Server Configuration

### Static Hosting (Netlify, Vercel)

```toml
# netlify.toml
[[redirects]]
  from = "/*"
  to = "/index.html"
  status = 200
```

```json
// vercel.json
{
  "rewrites": [
    { "source": "/(.*)", "destination": "/index.html" }
  ]
}
```

### Nginx

```nginx
server {
    listen 80;
    server_name example.com;
    root /var/www/app/dist;
    index index.html;
    
    # SPA fallback
    location / {
        try_files $uri $uri/ /index.html;
    }
    
    # Cache static assets
    location /assets/ {
        expires 1y;
        add_header Cache-Control "public, immutable";
    }
}
```

### Apache

```apache
<IfModule mod_rewrite.c>
    RewriteEngine On
    RewriteBase /
    RewriteRule ^index\.html$ - [L]
    RewriteCond %{REQUEST_FILENAME} !-f
    RewriteCond %{REQUEST_FILENAME} !-d
    RewriteRule . /index.html [L]
</IfModule>
```

## Environment Variables

```javascript
// Using environment variables
const config = {
  apiUrl: import.meta.env.VITE_API_URL,
  analyticsId: import.meta.env.VITE_ANALYTICS_ID
};
```

```bash
# .env
VITE_API_URL=https://api.example.com
VITE_ANALYTICS_ID=UA-123456-1
```

## Error Handling

### Global Error Boundary

```xml
<ErrorBoundary FallbackTemplate="{StaticResource ErrorFallback}">
    <App />
</ErrorBoundary>
```

```xml
<DataTemplate x:Key="ErrorFallback">
    <StackPanel HorizontalAlignment="Center" VerticalAlignment="Center">
        <TextBlock Text="Something went wrong" FontSize="24" />
        <TextBlock Text="{Binding Error.Message}" Opacity="0.7" />
        <Button Content="Reload" Click="{Binding Reload}" Margin="0,20,0,0" />
    </StackPanel>
</DataTemplate>
```

### Route Error Handling

```javascript
const routes = [
  {
    path: '/users/:id',
    component: () => import('./pages/User.xaml'),
    errorComponent: () => import('./pages/UserError.xaml'),
    loader: async ({ params }) => {
      const user = await fetchUser(params.id);
      if (!user) {
        throw new Error('User not found');
      }
      return user;
    }
  }
];
```

## Performance Tips

1. **Enable prerendering** - Faster initial paint
2. **Use lazy loading** - Smaller initial bundle
3. **Configure caching** - Long-term cache for assets
4. **Compress assets** - Enable gzip/brotli
5. **Use CDN** - Serve from edge locations
6. **Monitor performance** - Use profiler and devtools

## Best Practices

1. **Use history mode** - Better URLs, requires server config
2. **Implement guards** - Protect routes properly
3. **Handle 404s** - Catch-all route for unknown paths
4. **Show loading states** - During route transitions
5. **Prerender static content** - SEO and performance
6. **Configure caching** - Different strategies per resource

## Next Steps

- [Interop Guide](./interop.md) - External integrations
- [Binding Guide](./binding.md) - Connect route data
- [Getting Started](./getting-started.md) - Project setup
