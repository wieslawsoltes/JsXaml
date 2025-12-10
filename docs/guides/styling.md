# Styling Guide

JsXaml provides a powerful styling system based on Avalonia/WPF patterns, with styles compiled to efficient CSS.

## Inline Styles

Set properties directly on elements:

```xml
<Button Content="Styled Button"
        Background="#0078d4"
        Foreground="White"
        FontSize="14"
        Padding="16,8"
        CornerRadius="4" />
```

## Style Resources

Define reusable styles in resource dictionaries:

```xml
<Window.Resources>
    <Style x:Key="PrimaryButton" TargetType="Button">
        <Setter Property="Background" Value="#0078d4" />
        <Setter Property="Foreground" Value="White" />
        <Setter Property="FontSize" Value="14" />
        <Setter Property="Padding" Value="16,8" />
        <Setter Property="CornerRadius" Value="4" />
    </Style>
</Window.Resources>

<Button Style="{StaticResource PrimaryButton}" 
        Content="Primary Action" />
```

## Implicit Styles

Styles without x:Key apply to all controls of the target type:

```xml
<Window.Resources>
    <!-- Applies to ALL TextBlocks -->
    <Style TargetType="TextBlock">
        <Setter Property="FontFamily" Value="Segoe UI" />
        <Setter Property="FontSize" Value="14" />
        <Setter Property="Foreground" Value="#333" />
    </Style>
    
    <!-- Applies to ALL Buttons -->
    <Style TargetType="Button">
        <Setter Property="Padding" Value="12,6" />
        <Setter Property="CornerRadius" Value="4" />
    </Style>
</Window.Resources>
```

## Style Selectors

Use CSS-like selectors for more control:

```xml
<Style Selector="Button">
    <Setter Property="Background" Value="#f0f0f0" />
</Style>

<!-- Class selector -->
<Style Selector="Button.primary">
    <Setter Property="Background" Value="#0078d4" />
    <Setter Property="Foreground" Value="White" />
</Style>

<!-- Name selector -->
<Style Selector="#submitButton">
    <Setter Property="FontWeight" Value="Bold" />
</Style>

<!-- Descendant selector -->
<Style Selector="StackPanel > Button">
    <Setter Property="Margin" Value="0,5" />
</Style>
```

Apply classes to elements:

```xml
<Button Classes="primary" Content="Primary" />
<Button Classes="primary large" Content="Large Primary" />
```

## Pseudo-Classes

Style different states:

```xml
<Style Selector="Button">
    <Setter Property="Background" Value="#f0f0f0" />
</Style>

<Style Selector="Button:hover">
    <Setter Property="Background" Value="#e0e0e0" />
</Style>

<Style Selector="Button:pressed">
    <Setter Property="Background" Value="#d0d0d0" />
</Style>

<Style Selector="Button:disabled">
    <Setter Property="Opacity" Value="0.5" />
</Style>

<Style Selector="Button:focus">
    <Setter Property="BorderBrush" Value="#0078d4" />
    <Setter Property="BorderThickness" Value="2" />
</Style>
```

## Style Inheritance

Styles can inherit from other styles:

```xml
<Style x:Key="BaseButton" TargetType="Button">
    <Setter Property="FontSize" Value="14" />
    <Setter Property="Padding" Value="12,6" />
    <Setter Property="CornerRadius" Value="4" />
</Style>

<Style x:Key="PrimaryButton" 
       TargetType="Button" 
       BasedOn="{StaticResource BaseButton}">
    <Setter Property="Background" Value="#0078d4" />
    <Setter Property="Foreground" Value="White" />
</Style>

<Style x:Key="DangerButton" 
       TargetType="Button" 
       BasedOn="{StaticResource BaseButton}">
    <Setter Property="Background" Value="#d32f2f" />
    <Setter Property="Foreground" Value="White" />
</Style>
```

## Themes

### Theme Dictionary

Create a theme file `Themes/Light.xaml`:

```xml
<ResourceDictionary xmlns="urn:controls">
    <!-- Colors -->
    <Color x:Key="BackgroundColor">#ffffff</Color>
    <Color x:Key="ForegroundColor">#333333</Color>
    <Color x:Key="PrimaryColor">#0078d4</Color>
    <Color x:Key="AccentColor">#00b4d8</Color>
    
    <!-- Brushes -->
    <SolidColorBrush x:Key="BackgroundBrush" 
                     Color="{StaticResource BackgroundColor}" />
    <SolidColorBrush x:Key="ForegroundBrush" 
                     Color="{StaticResource ForegroundColor}" />
    <SolidColorBrush x:Key="PrimaryBrush" 
                     Color="{StaticResource PrimaryColor}" />
    
    <!-- Control Styles -->
    <Style TargetType="Window">
        <Setter Property="Background" 
                Value="{StaticResource BackgroundBrush}" />
    </Style>
    
    <Style TargetType="TextBlock">
        <Setter Property="Foreground" 
                Value="{StaticResource ForegroundBrush}" />
    </Style>
</ResourceDictionary>
```

### Dark Theme `Themes/Dark.xaml`:

```xml
<ResourceDictionary xmlns="urn:controls">
    <Color x:Key="BackgroundColor">#1e1e1e</Color>
    <Color x:Key="ForegroundColor">#d4d4d4</Color>
    <Color x:Key="PrimaryColor">#569cd6</Color>
    <Color x:Key="AccentColor">#4ec9b0</Color>
    
    <SolidColorBrush x:Key="BackgroundBrush" 
                     Color="{StaticResource BackgroundColor}" />
    <SolidColorBrush x:Key="ForegroundBrush" 
                     Color="{StaticResource ForegroundColor}" />
    <SolidColorBrush x:Key="PrimaryBrush" 
                     Color="{StaticResource PrimaryColor}" />
    
    <Style TargetType="Window">
        <Setter Property="Background" 
                Value="{StaticResource BackgroundBrush}" />
    </Style>
    
    <Style TargetType="TextBlock">
        <Setter Property="Foreground" 
                Value="{StaticResource ForegroundBrush}" />
    </Style>
</ResourceDictionary>
```

### Applying Themes

```xml
<Application.Resources>
    <ResourceDictionary>
        <ResourceDictionary.MergedDictionaries>
            <ResourceDictionary Source="Themes/Light.xaml" />
        </ResourceDictionary.MergedDictionaries>
    </ResourceDictionary>
</Application.Resources>
```

### Switching Themes at Runtime

```javascript
import { themeManager } from '@jsxaml/runtime';

// Switch to dark theme
themeManager.setTheme('dark');

// Toggle theme
themeManager.toggleTheme();

// Get current theme
const current = themeManager.currentTheme;
```

## Dynamic Resources

Use DynamicResource for values that change at runtime:

```xml
<Button Background="{DynamicResource PrimaryBrush}"
        Content="Themed Button" />
```

Dynamic resources update automatically when the theme changes.

## CSS Variables

JsXaml maps resources to CSS variables for performance:

```css
/* Generated CSS */
:root {
    --jsxaml-BackgroundColor: #ffffff;
    --jsxaml-ForegroundColor: #333333;
    --jsxaml-PrimaryColor: #0078d4;
}

/* When theme changes */
:root[data-theme="dark"] {
    --jsxaml-BackgroundColor: #1e1e1e;
    --jsxaml-ForegroundColor: #d4d4d4;
    --jsxaml-PrimaryColor: #569cd6;
}
```

## Triggers

Style setters that activate on conditions:

```xml
<Style TargetType="ListBoxItem">
    <Setter Property="Background" Value="Transparent" />
    
    <Style.Triggers>
        <Trigger Property="IsSelected" Value="True">
            <Setter Property="Background" Value="#0078d4" />
            <Setter Property="Foreground" Value="White" />
        </Trigger>
        
        <Trigger Property="IsMouseOver" Value="True">
            <Setter Property="Background" Value="#e0e0e0" />
        </Trigger>
    </Style.Triggers>
</Style>
```

## Multi-Triggers

Triggers that require multiple conditions:

```xml
<Style TargetType="Button">
    <Style.Triggers>
        <MultiTrigger>
            <MultiTrigger.Conditions>
                <Condition Property="IsMouseOver" Value="True" />
                <Condition Property="IsPressed" Value="False" />
            </MultiTrigger.Conditions>
            <Setter Property="Background" Value="#e0e0e0" />
        </MultiTrigger>
    </Style.Triggers>
</Style>
```

## Data Triggers

Triggers based on data binding values:

```xml
<Style TargetType="Border">
    <Style.Triggers>
        <DataTrigger Binding="{Binding Status}" Value="Error">
            <Setter Property="BorderBrush" Value="Red" />
            <Setter Property="BorderThickness" Value="2" />
        </DataTrigger>
        
        <DataTrigger Binding="{Binding Status}" Value="Success">
            <Setter Property="BorderBrush" Value="Green" />
        </DataTrigger>
    </Style.Triggers>
</Style>
```

## Design System Example

Create a cohesive design system:

```xml
<ResourceDictionary xmlns="urn:controls">
    <!-- Spacing Scale -->
    <Thickness x:Key="SpacingXS">4</Thickness>
    <Thickness x:Key="SpacingSM">8</Thickness>
    <Thickness x:Key="SpacingMD">16</Thickness>
    <Thickness x:Key="SpacingLG">24</Thickness>
    <Thickness x:Key="SpacingXL">32</Thickness>
    
    <!-- Typography -->
    <x:Double x:Key="FontSizeXS">12</x:Double>
    <x:Double x:Key="FontSizeSM">14</x:Double>
    <x:Double x:Key="FontSizeMD">16</x:Double>
    <x:Double x:Key="FontSizeLG">20</x:Double>
    <x:Double x:Key="FontSizeXL">24</x:Double>
    <x:Double x:Key="FontSize2XL">32</x:Double>
    
    <!-- Border Radius -->
    <CornerRadius x:Key="RadiusSM">4</CornerRadius>
    <CornerRadius x:Key="RadiusMD">8</CornerRadius>
    <CornerRadius x:Key="RadiusLG">12</CornerRadius>
    <CornerRadius x:Key="RadiusFull">9999</CornerRadius>
    
    <!-- Shadows (via CSS) -->
    <BoxShadow x:Key="ShadowSM">0 1px 2px rgba(0,0,0,0.1)</BoxShadow>
    <BoxShadow x:Key="ShadowMD">0 4px 6px rgba(0,0,0,0.1)</BoxShadow>
    <BoxShadow x:Key="ShadowLG">0 10px 15px rgba(0,0,0,0.1)</BoxShadow>
</ResourceDictionary>
```

## Best Practices

1. **Use implicit styles sparingly** - Explicit styles are easier to track
2. **Create a design system** - Define spacing, colors, typography once
3. **Prefer DynamicResource for theme values** - Enables runtime theme switching
4. **Use style inheritance** - Avoid duplicating setters
5. **Keep selectors simple** - Complex selectors are harder to debug
6. **Test with both themes** - Ensure all UI looks good in light and dark

## Next Steps

- [Binding Guide](./binding.md) - Connect data to styles
- [Animations Guide](./animations.md) - Animate style changes
- [Templates Guide](./templates.md) - Style entire controls
