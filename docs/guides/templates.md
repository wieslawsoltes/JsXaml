# Templates Guide

Templates in JsXaml define how controls and data are rendered, enabling powerful customization and reuse.

## Control Templates

Define the visual structure of a control:

```xml
<Style TargetType="Button">
    <Setter Property="Template">
        <ControlTemplate TargetType="Button">
            <Border Background="{TemplateBinding Background}"
                    BorderBrush="{TemplateBinding BorderBrush}"
                    BorderThickness="{TemplateBinding BorderThickness}"
                    CornerRadius="{TemplateBinding CornerRadius}"
                    Padding="{TemplateBinding Padding}">
                <ContentPresenter HorizontalAlignment="Center"
                                  VerticalAlignment="Center" />
            </Border>
        </ControlTemplate>
    </Setter>
</Style>
```

### TemplateBinding

Connect template elements to control properties:

```xml
<ControlTemplate TargetType="Button">
    <Border Background="{TemplateBinding Background}"
            BorderBrush="{TemplateBinding BorderBrush}"
            BorderThickness="{TemplateBinding BorderThickness}">
        <ContentPresenter />
    </Border>
</ControlTemplate>
```

### ContentPresenter

Displays the control's content:

```xml
<ControlTemplate TargetType="Button">
    <Border>
        <!-- Content goes here -->
        <ContentPresenter Content="{TemplateBinding Content}"
                         ContentTemplate="{TemplateBinding ContentTemplate}" />
    </Border>
</ControlTemplate>
```

### Named Parts

Reference template elements from code:

```xml
<ControlTemplate TargetType="TextBox">
    <Border x:Name="PART_Border">
        <Grid>
            <TextBlock x:Name="PART_Placeholder" 
                      Text="{TemplateBinding Placeholder}"
                      Opacity="0.5" />
            <ScrollViewer x:Name="PART_ContentHost" />
        </Grid>
    </Border>
</ControlTemplate>
```

Access in code-behind:

```javascript
class CustomTextBox extends TextBox {
  onApplyTemplate() {
    super.onApplyTemplate();
    this.placeholderElement = this.getTemplateChild('PART_Placeholder');
    this.borderElement = this.getTemplateChild('PART_Border');
  }
}
```

## Data Templates

Define how data items are rendered:

```xml
<DataTemplate x:Key="PersonTemplate">
    <StackPanel Orientation="Horizontal" Margin="0,5">
        <Border Width="40" Height="40" CornerRadius="20"
                Background="{Binding AvatarColor}">
            <TextBlock Text="{Binding Initials}"
                      HorizontalAlignment="Center"
                      VerticalAlignment="Center"
                      Foreground="White" />
        </Border>
        <StackPanel Margin="10,0">
            <TextBlock Text="{Binding Name}" FontWeight="Bold" />
            <TextBlock Text="{Binding Email}" Opacity="0.7" />
        </StackPanel>
    </StackPanel>
</DataTemplate>
```

### Using Data Templates

```xml
<!-- Explicit template -->
<ContentControl Content="{Binding SelectedPerson}"
                ContentTemplate="{StaticResource PersonTemplate}" />

<!-- ItemTemplate for lists -->
<ListBox ItemsSource="{Binding People}"
         ItemTemplate="{StaticResource PersonTemplate}" />
```

### Implicit Data Templates

Apply automatically based on data type:

```xml
<Window.Resources>
    <!-- Applied to all Person objects -->
    <DataTemplate DataType="{x:Type local:Person}">
        <StackPanel Orientation="Horizontal">
            <TextBlock Text="{Binding Name}" FontWeight="Bold" />
            <TextBlock Text="{Binding Age}" Margin="10,0" />
        </StackPanel>
    </DataTemplate>
    
    <!-- Applied to all Product objects -->
    <DataTemplate DataType="{x:Type local:Product}">
        <Border Background="#f5f5f5" Padding="10">
            <StackPanel>
                <TextBlock Text="{Binding Name}" FontSize="16" />
                <TextBlock Text="{Binding Price, StringFormat='${0:F2}'}" />
            </StackPanel>
        </Border>
    </DataTemplate>
</Window.Resources>

<!-- Automatically uses correct template -->
<ItemsControl ItemsSource="{Binding MixedItems}" />
```

## Template Selectors

Choose templates dynamically:

```javascript
// TemplateSelectors.js
export class TaskTemplateSelector {
  selectTemplate(item, container) {
    if (item.isCompleted) {
      return this.completedTemplate;
    } else if (item.priority === 'high') {
      return this.highPriorityTemplate;
    }
    return this.defaultTemplate;
  }
}
```

```xml
<ListBox ItemsSource="{Binding Tasks}">
    <ListBox.ItemTemplateSelector>
        <local:TaskTemplateSelector
            DefaultTemplate="{StaticResource DefaultTaskTemplate}"
            CompletedTemplate="{StaticResource CompletedTaskTemplate}"
            HighPriorityTemplate="{StaticResource HighPriorityTaskTemplate}" />
    </ListBox.ItemTemplateSelector>
</ListBox>
```

## Items Controls

### ItemsControl

Base control for displaying collections:

```xml
<ItemsControl ItemsSource="{Binding Items}">
    <ItemsControl.ItemTemplate>
        <DataTemplate>
            <Border Margin="5" Padding="10" Background="#f0f0f0">
                <TextBlock Text="{Binding Name}" />
            </Border>
        </DataTemplate>
    </ItemsControl.ItemTemplate>
</ItemsControl>
```

### ItemsPanel

Customize the panel that holds items:

```xml
<ItemsControl ItemsSource="{Binding Items}">
    <ItemsControl.ItemsPanel>
        <ItemsPanelTemplate>
            <WrapPanel Orientation="Horizontal" />
        </ItemsPanelTemplate>
    </ItemsControl.ItemsPanel>
    <ItemsControl.ItemTemplate>
        <DataTemplate>
            <Border Width="100" Height="100" Margin="5">
                <TextBlock Text="{Binding Name}" />
            </Border>
        </DataTemplate>
    </ItemsControl.ItemTemplate>
</ItemsControl>
```

### ListBox

Selectable items:

```xml
<ListBox ItemsSource="{Binding People}"
         SelectedItem="{Binding SelectedPerson, Mode=TwoWay}"
         SelectionMode="Extended">
    <ListBox.ItemTemplate>
        <DataTemplate>
            <StackPanel Orientation="Horizontal" Margin="5">
                <TextBlock Text="{Binding Name}" Width="150" />
                <TextBlock Text="{Binding Department}" />
            </StackPanel>
        </DataTemplate>
    </ListBox.ItemTemplate>
</ListBox>
```

### ComboBox

Dropdown selection:

```xml
<ComboBox ItemsSource="{Binding Countries}"
          SelectedItem="{Binding SelectedCountry, Mode=TwoWay}"
          DisplayMemberPath="Name">
    <ComboBox.ItemTemplate>
        <DataTemplate>
            <StackPanel Orientation="Horizontal">
                <TextBlock Text="{Binding Flag}" Width="30" />
                <TextBlock Text="{Binding Name}" />
            </StackPanel>
        </DataTemplate>
    </ComboBox.ItemTemplate>
</ComboBox>
```

## Virtualization

Efficiently render large lists:

```xml
<ListBox ItemsSource="{Binding LargeCollection}"
         VirtualizingPanel.IsVirtualizing="True"
         VirtualizingPanel.VirtualizationMode="Recycling"
         VirtualizingPanel.ScrollUnit="Pixel">
    <ListBox.ItemTemplate>
        <DataTemplate>
            <Border Height="50" Margin="2">
                <TextBlock Text="{Binding Name}" 
                          VerticalAlignment="Center" />
            </Border>
        </DataTemplate>
    </ListBox.ItemTemplate>
</ListBox>
```

### VirtualizingStackPanel

```xml
<ItemsControl ItemsSource="{Binding Items}">
    <ItemsControl.ItemsPanel>
        <ItemsPanelTemplate>
            <VirtualizingStackPanel />
        </ItemsPanelTemplate>
    </ItemsControl.ItemsPanel>
</ItemsControl>
```

## Hierarchical Templates

For tree structures:

```xml
<TreeView ItemsSource="{Binding RootNodes}">
    <TreeView.ItemTemplate>
        <HierarchicalDataTemplate ItemsSource="{Binding Children}">
            <StackPanel Orientation="Horizontal">
                <Image Source="{Binding Icon}" Width="16" Height="16" />
                <TextBlock Text="{Binding Name}" Margin="5,0" />
            </StackPanel>
        </HierarchicalDataTemplate>
    </TreeView.ItemTemplate>
</TreeView>
```

## Custom Control Example

Creating a custom Card control:

### Card.xaml

```xml
<ResourceDictionary xmlns="urn:controls"
                    xmlns:x="urn:schemas-jsxaml:xaml"
                    xmlns:local="clr-namespace:MyApp.Controls">
    
    <Style TargetType="local:Card">
        <Setter Property="Background" Value="White" />
        <Setter Property="BorderBrush" Value="#e0e0e0" />
        <Setter Property="BorderThickness" Value="1" />
        <Setter Property="CornerRadius" Value="8" />
        <Setter Property="Padding" Value="16" />
        <Setter Property="Template">
            <ControlTemplate TargetType="local:Card">
                <Border Background="{TemplateBinding Background}"
                        BorderBrush="{TemplateBinding BorderBrush}"
                        BorderThickness="{TemplateBinding BorderThickness}"
                        CornerRadius="{TemplateBinding CornerRadius}"
                        Padding="{TemplateBinding Padding}"
                        BoxShadow="0 2px 4px rgba(0,0,0,0.1)">
                    <StackPanel>
                        <!-- Header -->
                        <ContentPresenter x:Name="PART_Header"
                            Content="{TemplateBinding Header}"
                            ContentTemplate="{TemplateBinding HeaderTemplate}"
                            Visibility="{TemplateBinding HasHeader}" />
                        
                        <Border x:Name="PART_HeaderSeparator"
                                Height="1"
                                Background="#e0e0e0"
                                Margin="0,12"
                                Visibility="{TemplateBinding HasHeader}" />
                        
                        <!-- Content -->
                        <ContentPresenter Content="{TemplateBinding Content}"
                            ContentTemplate="{TemplateBinding ContentTemplate}" />
                        
                        <!-- Footer -->
                        <Border x:Name="PART_FooterSeparator"
                                Height="1"
                                Background="#e0e0e0"
                                Margin="0,12"
                                Visibility="{TemplateBinding HasFooter}" />
                        
                        <ContentPresenter x:Name="PART_Footer"
                            Content="{TemplateBinding Footer}"
                            ContentTemplate="{TemplateBinding FooterTemplate}"
                            Visibility="{TemplateBinding HasFooter}" />
                    </StackPanel>
                </Border>
            </ControlTemplate>
        </Setter>
    </Style>
</ResourceDictionary>
```

### Card.js

```javascript
import { ContentControl, DependencyProperty } from '@jsxaml/runtime';

export class Card extends ContentControl {
  static HeaderProperty = DependencyProperty.register(
    'Header', Card, { defaultValue: null }
  );
  
  static FooterProperty = DependencyProperty.register(
    'Footer', Card, { defaultValue: null }
  );
  
  static HeaderTemplateProperty = DependencyProperty.register(
    'HeaderTemplate', Card, { defaultValue: null }
  );
  
  static FooterTemplateProperty = DependencyProperty.register(
    'FooterTemplate', Card, { defaultValue: null }
  );
  
  get header() { return this.getValue(Card.HeaderProperty); }
  set header(value) { this.setValue(Card.HeaderProperty, value); }
  
  get footer() { return this.getValue(Card.FooterProperty); }
  set footer(value) { this.setValue(Card.FooterProperty, value); }
  
  get hasHeader() { return this.header != null; }
  get hasFooter() { return this.footer != null; }
}
```

### Using the Card

```xml
<local:Card>
    <local:Card.Header>
        <TextBlock Text="Card Title" FontWeight="Bold" FontSize="18" />
    </local:Card.Header>
    
    <StackPanel>
        <TextBlock Text="This is the card content." />
        <TextBlock Text="It can contain any elements." />
    </StackPanel>
    
    <local:Card.Footer>
        <StackPanel Orientation="Horizontal" HorizontalAlignment="Right">
            <Button Content="Cancel" Margin="0,0,10,0" />
            <Button Content="Save" Classes="primary" />
        </StackPanel>
    </local:Card.Footer>
</local:Card>
```

## Best Practices

1. **Use TemplateBinding** - For control properties in templates
2. **Name important parts** - Use PART_ prefix for template children
3. **Keep templates focused** - Single responsibility per template
4. **Use DataTemplates for data** - Control templates for controls
5. **Enable virtualization** - For large collections
6. **Make templates responsive** - Use alignment and stretch
7. **Test with different data** - Empty, single, many items

## Next Steps

- [Animations Guide](./animations.md) - Animate templates
- [Styling Guide](./styling.md) - Style templated controls
- [Binding Guide](./binding.md) - Bind template elements
