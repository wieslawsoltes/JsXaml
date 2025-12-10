# Data Binding Guide

JsXaml provides a powerful data binding system that connects your UI to data sources with automatic updates.

## Basic Binding

Bind a property to a data source:

```xml
<TextBlock Text="{Binding Name}" />
```

This binds the `Text` property to the `Name` property of the DataContext.

## DataContext

DataContext is the default source for bindings. Set it on a parent element:

```xml
<StackPanel DataContext="{Binding ViewModel}">
    <TextBlock Text="{Binding Title}" />
    <TextBlock Text="{Binding Description}" />
</StackPanel>
```

Or in code:

```javascript
class MainWindow extends FrameworkElement {
  constructor() {
    super();
    this.dataContext = {
      name: 'John Doe',
      email: 'john@example.com',
      age: 30
    };
  }
}
```

## Binding Modes

### OneWay (Default)

Source → Target. Updates flow from source to UI:

```xml
<TextBlock Text="{Binding Name, Mode=OneWay}" />
```

### TwoWay

Source ↔ Target. Updates flow both directions:

```xml
<TextBox Text="{Binding Name, Mode=TwoWay}" />
```

Use TwoWay for input controls that modify data.

### OneTime

Source → Target (once). Value set initially, no updates:

```xml
<TextBlock Text="{Binding Version, Mode=OneTime}" />
```

### OneWayToSource

Target → Source. Updates flow from UI to source:

```xml
<TextBox Text="{Binding SearchQuery, Mode=OneWayToSource}" />
```

## Binding Path

Navigate through object properties:

```xml
<!-- Simple property -->
<TextBlock Text="{Binding Name}" />

<!-- Nested property -->
<TextBlock Text="{Binding User.Address.City}" />

<!-- Indexer -->
<TextBlock Text="{Binding Items[0].Name}" />

<!-- Current DataContext -->
<TextBlock Text="{Binding .}" />
<TextBlock Text="{Binding}" />
```

## Binding Sources

### ElementName

Bind to another element:

```xml
<Slider x:Name="opacitySlider" 
        Minimum="0" Maximum="1" Value="1" />

<Rectangle Opacity="{Binding Value, ElementName=opacitySlider}"
           Fill="Blue" Width="100" Height="100" />
```

### RelativeSource

Bind to ancestors in the visual tree:

```xml
<!-- Bind to parent's property -->
<TextBlock Text="{Binding Width, 
    RelativeSource={RelativeSource AncestorType=Border}}" />

<!-- Bind to templated parent -->
<TextBlock Text="{Binding Title, 
    RelativeSource={RelativeSource TemplatedParent}}" />

<!-- Bind to self -->
<Button Content="{Binding ActualWidth, 
    RelativeSource={RelativeSource Self}}" />
```

### StaticResource

Bind to a resource:

```xml
<Button Background="{StaticResource PrimaryBrush}" />
```

## Value Converters

Transform values between source and target:

### Creating a Converter

```javascript
// converters.js
export const boolToVisibilityConverter = {
  convert(value) {
    return value ? 'Visible' : 'Collapsed';
  },
  convertBack(value) {
    return value === 'Visible';
  }
};

export const dateFormatConverter = {
  convert(value, parameter) {
    if (!value) return '';
    const format = parameter || 'short';
    return new Date(value).toLocaleDateString(undefined, {
      dateStyle: format
    });
  }
};

export const currencyConverter = {
  convert(value, parameter) {
    const currency = parameter || 'USD';
    return new Intl.NumberFormat(undefined, {
      style: 'currency',
      currency
    }).format(value);
  }
};
```

### Using Converters

```xml
<Window.Resources>
    <local:BoolToVisibilityConverter x:Key="BoolToVisibility" />
    <local:DateFormatConverter x:Key="DateFormat" />
    <local:CurrencyConverter x:Key="Currency" />
</Window.Resources>

<StackPanel>
    <!-- Boolean to visibility -->
    <Border Visibility="{Binding IsVisible, 
        Converter={StaticResource BoolToVisibility}}">
        <TextBlock Text="Conditionally visible" />
    </Border>
    
    <!-- Date formatting -->
    <TextBlock Text="{Binding CreatedDate, 
        Converter={StaticResource DateFormat}, 
        ConverterParameter=long}" />
    
    <!-- Currency formatting -->
    <TextBlock Text="{Binding Price, 
        Converter={StaticResource Currency}, 
        ConverterParameter=EUR}" />
</StackPanel>
```

### Built-in Converters

```xml
<!-- Negate boolean -->
<Button IsEnabled="{Binding IsBusy, Converter={x:Negate}}" />

<!-- String format -->
<TextBlock Text="{Binding Count, StringFormat='Items: {0}'}" />

<!-- Null to visibility -->
<Border Visibility="{Binding SelectedItem, 
    Converter={x:NullToCollapsed}}" />
```

## String Formatting

Format values directly in binding:

```xml
<!-- Simple format -->
<TextBlock Text="{Binding Price, StringFormat='Price: ${0:F2}'}" />

<!-- Date format -->
<TextBlock Text="{Binding Date, StringFormat='{0:MMMM dd, yyyy}'}" />

<!-- Multiple values (MultiBinding) -->
<TextBlock>
    <TextBlock.Text>
        <MultiBinding StringFormat="{}{0} ({1})">
            <Binding Path="Name" />
            <Binding Path="Age" />
        </MultiBinding>
    </TextBlock.Text>
</TextBlock>
```

## Fallback Values

Provide defaults when binding fails:

```xml
<!-- FallbackValue when source is unavailable -->
<TextBlock Text="{Binding Name, FallbackValue='Unknown'}" />

<!-- TargetNullValue when source is null -->
<TextBlock Text="{Binding Description, 
    TargetNullValue='No description provided'}" />
```

## Validation

### Validation Rules

```xml
<TextBox>
    <TextBox.Text>
        <Binding Path="Email" UpdateSourceTrigger="PropertyChanged">
            <Binding.ValidationRules>
                <local:EmailValidationRule />
                <local:RequiredRule ErrorMessage="Email is required" />
            </Binding.ValidationRules>
        </Binding>
    </TextBox.Text>
</TextBox>
```

### Creating Validation Rules

```javascript
export class EmailValidationRule {
  validate(value) {
    if (!value) {
      return { isValid: false, error: 'Email is required' };
    }
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(value)) {
      return { isValid: false, error: 'Invalid email format' };
    }
    return { isValid: true };
  }
}
```

### Error Display

```xml
<Style TargetType="TextBox">
    <Style.Triggers>
        <Trigger Property="Validation.HasError" Value="True">
            <Setter Property="BorderBrush" Value="Red" />
            <Setter Property="ToolTip" 
                Value="{Binding (Validation.Errors)[0].ErrorContent, 
                    RelativeSource={RelativeSource Self}}" />
        </Trigger>
    </Style.Triggers>
</Style>
```

## Commands

Connect UI actions to methods:

### Using Commands

```xml
<Button Content="Save" 
        Command="{Binding SaveCommand}"
        CommandParameter="{Binding SelectedItem}" />
```

### Creating Commands

```javascript
import { RelayCommand } from '@jsxaml/runtime';

class ViewModel {
  constructor() {
    this.saveCommand = new RelayCommand(
      (param) => this.save(param),
      (param) => this.canSave(param)
    );
    
    this.deleteCommand = new RelayCommand(
      () => this.delete(),
      () => this.selectedItem != null
    );
  }
  
  save(item) {
    // Save logic
  }
  
  canSave(item) {
    return item != null && !this.isBusy;
  }
  
  delete() {
    // Delete logic
  }
}
```

### Async Commands

```javascript
import { AsyncRelayCommand } from '@jsxaml/runtime';

class ViewModel {
  constructor() {
    this.loadCommand = new AsyncRelayCommand(
      async () => {
        this.isBusy = true;
        try {
          this.items = await fetch('/api/items').then(r => r.json());
        } finally {
          this.isBusy = false;
        }
      },
      () => !this.isBusy
    );
  }
}
```

## Observable Collections

Collections that notify when items change:

```javascript
import { ObservableCollection } from '@jsxaml/runtime';

class ViewModel {
  constructor() {
    this.items = new ObservableCollection([
      { id: 1, name: 'Item 1' },
      { id: 2, name: 'Item 2' }
    ]);
  }
  
  addItem(item) {
    this.items.add(item);  // UI updates automatically
  }
  
  removeItem(item) {
    this.items.remove(item);  // UI updates automatically
  }
}
```

Bind to the collection:

```xml
<ItemsControl ItemsSource="{Binding Items}">
    <ItemsControl.ItemTemplate>
        <DataTemplate>
            <TextBlock Text="{Binding Name}" />
        </DataTemplate>
    </ItemsControl.ItemTemplate>
</ItemsControl>
```

## Property Change Notification

Make objects observable:

```javascript
import { Observable, observable } from '@jsxaml/runtime';

class Person extends Observable {
  @observable name = '';
  @observable age = 0;
  @observable email = '';
}

// Or without decorators:
class Person extends Observable {
  constructor() {
    super();
    this.defineObservable('name', '');
    this.defineObservable('age', 0);
    this.defineObservable('email', '');
  }
}
```

## Debugging Bindings

### Binding Diagnostics

```javascript
import { bindingDiagnostics } from '@jsxaml/devtools';

// Enable diagnostics
bindingDiagnostics.enable();

// Listen for errors
bindingDiagnostics.subscribe((diagnostic) => {
  console.log(`Binding ${diagnostic.severity}:`, diagnostic.message);
});
```

### Trace Bindings

```xml
<!-- Add TraceLevel for debugging -->
<TextBlock Text="{Binding Name, diag:TraceLevel=High}" />
```

## Best Practices

1. **Use TwoWay only when needed** - Default OneWay is more predictable
2. **Prefer path binding over code** - Declarative bindings are clearer
3. **Create reusable converters** - Don't duplicate conversion logic
4. **Validate input** - Use ValidationRules for user input
5. **Use commands for actions** - Not event handlers in XAML
6. **Keep ViewModels testable** - No UI dependencies in ViewModel
7. **Use ObservableCollection for lists** - Regular arrays don't notify

## Next Steps

- [Templates Guide](./templates.md) - Template data items
- [Styling Guide](./styling.md) - Style based on binding values
- [Interop Guide](./interop.md) - Connect to external data sources
