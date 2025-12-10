# JsXaml Documentation

Welcome to JsXaml, a XAML-to-JavaScript compiler and runtime that brings Avalonia-like UI development to the web.

## Table of Contents

### Getting Started
- [Introduction](./guides/getting-started.md) - Quick start guide and installation
- [Project Setup](./guides/project-setup.md) - Setting up a new JsXaml project

### Core Concepts
- [Layout](./guides/layout.md) - Panel controls and layout system
- [Styling](./guides/styling.md) - Styles, selectors, and themes
- [Data Binding](./guides/binding.md) - Binding engine and data flow
- [Templates](./guides/templates.md) - Control and data templates
- [Animations](./guides/animations.md) - Storyboards and visual states
- [Interop](./guides/interop.md) - Web component and framework integration
- [Hosting](./guides/hosting.md) - Mounting, routing, and deployment

### API Reference
- [Runtime API](./api/runtime.md) - Core runtime classes
- [Compiler API](./api/compiler.md) - Compiler and CLI tools
- [Devtools API](./api/devtools.md) - Debugging and profiling tools

### Samples
- [Todo App](../packages/samples/src/todo/) - Complete todo application
- [Dashboard](../packages/samples/src/dashboard/) - Data dashboard demo
- [Theming](../packages/samples/src/theming/) - Theme switching demo
- [Virtualization](../packages/samples/src/virtualization/) - List virtualization
- [Animation Gallery](../packages/samples/src/animations/) - Animation showcase

## Quick Start

```bash
# Install dependencies
npm install @jsxaml/runtime @jsxaml/compiler

# Create a XAML file
cat > App.xaml << 'EOF'
<StackPanel xmlns="urn:controls">
  <TextBlock Text="Hello, JsXaml!" />
  <Button Content="Click Me" />
</StackPanel>
EOF

# Compile and run
npx jsxaml compile App.xaml
```

## Philosophy

JsXaml aims to:
- **Preserve Avalonia-like DX** - Familiar XAML syntax and concepts
- **Target plain HTML/CSS/JS** - No framework dependencies required
- **Compile-time optimization** - Transform XAML to efficient JavaScript
- **Modular runtime** - Tree-shakeable components for minimal bundles

## License

MIT License - see [LICENSE](../LICENSE) for details.
