# Getting Started with JsXaml

JsXaml is a XAML-to-JavaScript compiler and runtime that lets you build web applications using familiar XAML syntax from Avalonia and WPF.

## Installation

```bash
# Using npm
npm install @jsxaml/runtime @jsxaml/compiler

# Using pnpm
pnpm add @jsxaml/runtime @jsxaml/compiler
```

## Your First XAML File

Create a file named `MainWindow.xaml`:

```xml
<Window xmlns="urn:controls"
        xmlns:x="urn:schemas-jsxaml:xaml"
        Title="My First App"
        Width="400"
        Height="300">
    <StackPanel Orientation="Vertical" Margin="20">
        <TextBlock Text="Welcome to JsXaml!" 
                   FontSize="24" 
                   FontWeight="Bold" />
        
        <TextBox x:Name="nameInput" 
                 Placeholder="Enter your name" 
                 Margin="0,10" />
        
        <Button Content="Say Hello" 
                Click="onHelloClick" />
        
        <TextBlock x:Name="greeting" 
                   Margin="0,10" />
    </StackPanel>
</Window>
```

## Adding Code-Behind

Create `MainWindow.js` alongside your XAML:

```javascript
import { FrameworkElement } from '@jsxaml/runtime';

export class MainWindow extends FrameworkElement {
  onHelloClick() {
    const name = this.nameInput.text || 'World';
    this.greeting.text = `Hello, ${name}!`;
  }
}
```

## Compiling XAML

Use the CLI to compile your XAML files:

```bash
# Compile a single file
npx jsxaml compile MainWindow.xaml

# Compile a directory
npx jsxaml compile src/ --out dist/

# Watch mode for development
npx jsxaml watch src/ --out dist/
```

## Mounting Your Application

In your `index.js`:

```javascript
import { mount } from '@jsxaml/runtime';
import { MainWindow } from './MainWindow.js';

// Mount to a DOM element
mount(MainWindow, document.getElementById('app'));
```

## Project Structure

A typical JsXaml project looks like:

```
my-app/
├── package.json
├── index.html
├── src/
│   ├── index.js          # Entry point
│   ├── App.xaml          # Application resources
│   ├── MainWindow.xaml   # Main window
│   ├── MainWindow.js     # Code-behind
│   └── components/
│       ├── Header.xaml
│       └── Footer.xaml
└── dist/                 # Compiled output
```

## Using with Vite

JsXaml works great with Vite for fast development:

```javascript
// vite.config.js
import { defineConfig } from 'vite';
import { jsxamlPlugin } from '@jsxaml/compiler/vite';

export default defineConfig({
  plugins: [jsxamlPlugin()],
});
```

## Development Tools

Check your project for common issues:

```bash
npx jsxaml doctor
```

This will scan for:
- Missing namespace declarations
- Duplicate x:Name attributes
- Unbound resources
- Other common problems

## Next Steps

- [Layout Guide](./layout.md) - Learn about layout panels
- [Styling Guide](./styling.md) - Apply styles and themes
- [Binding Guide](./binding.md) - Connect data to UI
- [Samples](../../packages/samples/) - Explore example applications

## Troubleshooting

### Common Issues

**XAML compilation fails:**
- Check namespace declarations (xmlns)
- Verify all elements are properly closed
- Run `jsxaml doctor` to find issues

**Bindings not updating:**
- Ensure DataContext is set
- Check binding path matches property names
- Use TwoWay mode for input controls

**Styles not applying:**
- Verify selector syntax
- Check style is in scope (resources)
- Use browser devtools to inspect

### Getting Help

- [GitHub Issues](https://github.com/example/jsxaml/issues)
- [API Reference](../api/runtime.md)
