# Layout Guide

JsXaml provides a comprehensive layout system based on Avalonia/WPF patterns, translating to efficient CSS layouts.

## Panel Controls

### StackPanel

Arranges children in a single line, either horizontally or vertically.

```xml
<StackPanel Orientation="Vertical" Spacing="10">
    <Button Content="First" />
    <Button Content="Second" />
    <Button Content="Third" />
</StackPanel>
```

**Properties:**
- `Orientation` - `Vertical` (default) or `Horizontal`
- `Spacing` - Gap between children (pixels)

### Grid

Arranges children in rows and columns.

```xml
<Grid RowDefinitions="Auto,*,Auto" 
      ColumnDefinitions="200,*">
    <!-- Header spans both columns -->
    <TextBlock Grid.Row="0" Grid.ColumnSpan="2" 
               Text="Header" />
    
    <!-- Sidebar -->
    <StackPanel Grid.Row="1" Grid.Column="0">
        <Button Content="Nav 1" />
        <Button Content="Nav 2" />
    </StackPanel>
    
    <!-- Main content -->
    <ContentPresenter Grid.Row="1" Grid.Column="1" />
    
    <!-- Footer spans both columns -->
    <TextBlock Grid.Row="2" Grid.ColumnSpan="2" 
               Text="Footer" />
</Grid>
```

**Row/Column Definitions:**
- `Auto` - Size to content
- `*` or `1*` - Take remaining space (star sizing)
- `2*` - Take twice as much as `1*`
- `100` - Fixed pixel size

**Attached Properties:**
- `Grid.Row` - Row index (0-based)
- `Grid.Column` - Column index (0-based)
- `Grid.RowSpan` - Number of rows to span
- `Grid.ColumnSpan` - Number of columns to span

### DockPanel

Docks children to edges with last child filling remaining space.

```xml
<DockPanel LastChildFill="True">
    <Menu DockPanel.Dock="Top">
        <MenuItem Header="File" />
    </Menu>
    
    <StatusBar DockPanel.Dock="Bottom">
        <TextBlock Text="Ready" />
    </StatusBar>
    
    <TreeView DockPanel.Dock="Left" Width="200" />
    
    <!-- Last child fills remaining space -->
    <ContentPresenter />
</DockPanel>
```

**Attached Properties:**
- `DockPanel.Dock` - `Left`, `Top`, `Right`, or `Bottom`

### Canvas

Positions children using absolute coordinates.

```xml
<Canvas>
    <Rectangle Canvas.Left="10" Canvas.Top="10"
               Width="100" Height="50" 
               Fill="Blue" />
    
    <Ellipse Canvas.Right="10" Canvas.Bottom="10"
             Width="80" Height="80"
             Fill="Red" />
</Canvas>
```

**Attached Properties:**
- `Canvas.Left` - Distance from left edge
- `Canvas.Top` - Distance from top edge
- `Canvas.Right` - Distance from right edge
- `Canvas.Bottom` - Distance from bottom edge

### WrapPanel

Arranges children in sequential position, wrapping to next line.

```xml
<WrapPanel Orientation="Horizontal" ItemWidth="100">
    <Button Content="One" />
    <Button Content="Two" />
    <Button Content="Three" />
    <Button Content="Four" />
    <Button Content="Five" />
</WrapPanel>
```

**Properties:**
- `Orientation` - Wrap direction
- `ItemWidth` - Uniform item width
- `ItemHeight` - Uniform item height

## Sizing

### Size Properties

```xml
<Button Width="100"           <!-- Fixed width -->
        Height="50"           <!-- Fixed height -->
        MinWidth="80"         <!-- Minimum width -->
        MaxWidth="200"        <!-- Maximum width -->
        MinHeight="30"        <!-- Minimum height -->
        MaxHeight="100" />    <!-- Maximum height -->
```

### Auto Sizing

By default, controls size to their content:

```xml
<Button Content="Short" />        <!-- Sizes to text -->
<Button Content="Much Longer Text" />  <!-- Wider button -->
```

### Stretch

Use HorizontalAlignment/VerticalAlignment to control stretching:

```xml
<Button Content="Stretch" 
        HorizontalAlignment="Stretch" />  <!-- Fill width -->
```

## Alignment

### HorizontalAlignment

```xml
<StackPanel>
    <Button Content="Left" HorizontalAlignment="Left" />
    <Button Content="Center" HorizontalAlignment="Center" />
    <Button Content="Right" HorizontalAlignment="Right" />
    <Button Content="Stretch" HorizontalAlignment="Stretch" />
</StackPanel>
```

### VerticalAlignment

```xml
<Grid Height="200">
    <Button Content="Top" VerticalAlignment="Top" />
    <Button Content="Center" VerticalAlignment="Center" />
    <Button Content="Bottom" VerticalAlignment="Bottom" />
    <Button Content="Stretch" VerticalAlignment="Stretch" />
</Grid>
```

## Margin and Padding

### Margin

Space outside the control:

```xml
<!-- Uniform margin -->
<Button Margin="10" />

<!-- Horizontal, Vertical -->
<Button Margin="10,5" />

<!-- Left, Top, Right, Bottom -->
<Button Margin="10,5,10,5" />
```

### Padding

Space inside the control (for containers):

```xml
<Border Padding="20">
    <TextBlock Text="Content with padding" />
</Border>
```

## Border

Wraps content with a border and background:

```xml
<Border Background="#f0f0f0"
        BorderBrush="Gray"
        BorderThickness="1"
        CornerRadius="8"
        Padding="16">
    <StackPanel>
        <TextBlock Text="Card Title" FontWeight="Bold" />
        <TextBlock Text="Card content goes here" />
    </StackPanel>
</Border>
```

## ScrollViewer

Adds scrolling to content larger than viewport:

```xml
<ScrollViewer Height="300"
              HorizontalScrollBarVisibility="Auto"
              VerticalScrollBarVisibility="Visible">
    <StackPanel>
        <!-- Many items that exceed container height -->
        <TextBlock Text="Item 1" />
        <TextBlock Text="Item 2" />
        <!-- ... more items ... -->
    </StackPanel>
</ScrollViewer>
```

**ScrollBarVisibility:**
- `Auto` - Show when needed
- `Visible` - Always show
- `Hidden` - Never show (but still scrollable)
- `Disabled` - No scrolling

## ViewBox

Scales content to fit container:

```xml
<ViewBox Width="200" Height="200" Stretch="Uniform">
    <Canvas Width="100" Height="100">
        <Ellipse Width="100" Height="100" Fill="Blue" />
    </Canvas>
</ViewBox>
```

**Stretch Modes:**
- `None` - No scaling
- `Fill` - Fill without preserving aspect ratio
- `Uniform` - Scale uniformly to fit
- `UniformToFill` - Scale uniformly to fill (may clip)

## Responsive Layout

### Using Star Sizing

```xml
<Grid ColumnDefinitions="*,2*">
    <Panel Grid.Column="0" />  <!-- 1/3 of width -->
    <Panel Grid.Column="1" />  <!-- 2/3 of width -->
</Grid>
```

### Combining Fixed and Flexible

```xml
<Grid ColumnDefinitions="200,*,Auto">
    <Panel Grid.Column="0" />  <!-- Fixed 200px sidebar -->
    <Panel Grid.Column="1" />  <!-- Flexible main area -->
    <Panel Grid.Column="2" />  <!-- Auto-sized panel -->
</Grid>
```

## CSS Mapping

JsXaml maps layout to efficient CSS:

| XAML | CSS |
|------|-----|
| StackPanel (Vertical) | `display: flex; flex-direction: column` |
| StackPanel (Horizontal) | `display: flex; flex-direction: row` |
| Grid | `display: grid` |
| Canvas | `position: relative` (children absolute) |
| DockPanel | `display: grid` with template areas |

## Best Practices

1. **Prefer Grid for complex layouts** - More flexible than nested StackPanels
2. **Use star sizing for responsiveness** - Adapts to different screen sizes
3. **Avoid fixed sizes when possible** - Let content determine size
4. **Use Margin for spacing** - Not empty panels or fixed sizes
5. **Consider ScrollViewer** - For content that may overflow

## Next Steps

- [Styling Guide](./styling.md) - Style your layouts
- [Templates Guide](./templates.md) - Create reusable templates
