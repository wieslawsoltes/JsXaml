# Animations Guide

JsXaml provides a powerful animation system built on the Web Animations API, with familiar XAML concepts.

## Storyboards

Create coordinated animations:

```xml
<Window.Resources>
    <Storyboard x:Key="FadeInAnimation">
        <DoubleAnimation Storyboard.TargetProperty="Opacity"
                        From="0" To="1" 
                        Duration="0:0:0.3" />
    </Storyboard>
    
    <Storyboard x:Key="SlideInAnimation">
        <DoubleAnimation Storyboard.TargetProperty="(Transform.TranslateX)"
                        From="-50" To="0" 
                        Duration="0:0:0.3" />
        <DoubleAnimation Storyboard.TargetProperty="Opacity"
                        From="0" To="1" 
                        Duration="0:0:0.3" />
    </Storyboard>
</Window.Resources>
```

### Starting Storyboards

```xml
<!-- From triggers -->
<Button Content="Fade In">
    <Button.Triggers>
        <EventTrigger RoutedEvent="Button.Click">
            <BeginStoryboard Storyboard="{StaticResource FadeInAnimation}" />
        </EventTrigger>
    </Button.Triggers>
</Button>

<!-- From code -->
<Button x:Name="animatedButton" Content="Animate Me" />
```

```javascript
// In code-behind
const storyboard = this.findResource('FadeInAnimation');
storyboard.begin(this.animatedButton);
```

## Animation Types

### DoubleAnimation

Animate numeric values:

```xml
<DoubleAnimation Storyboard.TargetProperty="Opacity"
                From="0" To="1"
                Duration="0:0:0.5" />

<DoubleAnimation Storyboard.TargetProperty="Width"
                To="200"
                Duration="0:0:0.3" />

<DoubleAnimation Storyboard.TargetProperty="(Transform.Rotation)"
                From="0" To="360"
                Duration="0:0:1"
                RepeatBehavior="Forever" />
```

### ColorAnimation

Animate colors:

```xml
<ColorAnimation Storyboard.TargetProperty="(Background).(SolidColorBrush.Color)"
               From="Red" To="Blue"
               Duration="0:0:0.5" />
```

### ThicknessAnimation

Animate thickness values (margin, padding, border):

```xml
<ThicknessAnimation Storyboard.TargetProperty="Margin"
                   From="0" To="20"
                   Duration="0:0:0.3" />
```

### PointAnimation

Animate point values:

```xml
<PointAnimation Storyboard.TargetProperty="(RenderTransformOrigin)"
               From="0,0" To="1,1"
               Duration="0:0:0.5" />
```

## Timing and Duration

### Duration

```xml
<!-- Hours:Minutes:Seconds.Milliseconds -->
<DoubleAnimation Duration="0:0:0.5" />   <!-- 500ms -->
<DoubleAnimation Duration="0:0:1" />     <!-- 1 second -->
<DoubleAnimation Duration="0:0:2.5" />   <!-- 2.5 seconds -->
```

### BeginTime

Delay before starting:

```xml
<Storyboard>
    <DoubleAnimation Storyboard.TargetProperty="Opacity"
                    From="0" To="1"
                    Duration="0:0:0.3" />
    <DoubleAnimation Storyboard.TargetProperty="(Transform.TranslateY)"
                    From="20" To="0"
                    Duration="0:0:0.3"
                    BeginTime="0:0:0.1" />  <!-- Starts 100ms after first -->
</Storyboard>
```

### RepeatBehavior

```xml
<!-- Repeat 3 times -->
<DoubleAnimation RepeatBehavior="3x" />

<!-- Repeat forever -->
<DoubleAnimation RepeatBehavior="Forever" />

<!-- Repeat for duration -->
<DoubleAnimation RepeatBehavior="0:0:10" />
```

### AutoReverse

```xml
<DoubleAnimation From="0" To="1" 
                Duration="0:0:0.5"
                AutoReverse="True"
                RepeatBehavior="Forever" />
```

## Easing Functions

Add natural motion:

```xml
<DoubleAnimation Duration="0:0:0.5">
    <DoubleAnimation.EasingFunction>
        <CubicEase EasingMode="EaseOut" />
    </DoubleAnimation.EasingFunction>
</DoubleAnimation>
```

### Available Easing Functions

```xml
<!-- Smooth start -->
<QuadraticEase EasingMode="EaseIn" />

<!-- Smooth end -->
<QuadraticEase EasingMode="EaseOut" />

<!-- Smooth both -->
<QuadraticEase EasingMode="EaseInOut" />

<!-- Bounce effect -->
<BounceEase Bounces="3" Bounciness="2" />

<!-- Elastic effect -->
<ElasticEase Oscillations="3" Springiness="3" />

<!-- Back overshoot -->
<BackEase Amplitude="1" />

<!-- Exponential -->
<ExponentialEase Exponent="2" />

<!-- Circular -->
<CircleEase />

<!-- Sine wave -->
<SineEase />

<!-- Power -->
<PowerEase Power="2" />
```

## Visual States

Manage control states:

```xml
<Style TargetType="Button">
    <Setter Property="Template">
        <ControlTemplate TargetType="Button">
            <Border x:Name="Root" Background="{TemplateBinding Background}">
                <VisualStateManager.VisualStateGroups>
                    <VisualStateGroup x:Name="CommonStates">
                        <VisualState x:Name="Normal" />
                        
                        <VisualState x:Name="PointerOver">
                            <Storyboard>
                                <ColorAnimation 
                                    Storyboard.TargetName="Root"
                                    Storyboard.TargetProperty="(Background).(Color)"
                                    To="#e0e0e0"
                                    Duration="0:0:0.15" />
                            </Storyboard>
                        </VisualState>
                        
                        <VisualState x:Name="Pressed">
                            <Storyboard>
                                <ColorAnimation 
                                    Storyboard.TargetName="Root"
                                    Storyboard.TargetProperty="(Background).(Color)"
                                    To="#d0d0d0"
                                    Duration="0:0:0.05" />
                                <DoubleAnimation
                                    Storyboard.TargetName="Root"
                                    Storyboard.TargetProperty="(Transform.Scale)"
                                    To="0.98"
                                    Duration="0:0:0.05" />
                            </Storyboard>
                        </VisualState>
                        
                        <VisualState x:Name="Disabled">
                            <Storyboard>
                                <DoubleAnimation 
                                    Storyboard.TargetName="Root"
                                    Storyboard.TargetProperty="Opacity"
                                    To="0.5"
                                    Duration="0:0:0.15" />
                            </Storyboard>
                        </VisualState>
                    </VisualStateGroup>
                </VisualStateManager.VisualStateGroups>
                
                <ContentPresenter HorizontalAlignment="Center"
                                 VerticalAlignment="Center" />
            </Border>
        </ControlTemplate>
    </Setter>
</Style>
```

### Visual State Transitions

```xml
<VisualStateGroup x:Name="CommonStates">
    <VisualStateGroup.Transitions>
        <VisualTransition From="Normal" To="PointerOver" 
                         GeneratedDuration="0:0:0.15" />
        <VisualTransition From="PointerOver" To="Normal" 
                         GeneratedDuration="0:0:0.25" />
        <VisualTransition To="Pressed" 
                         GeneratedDuration="0:0:0.05" />
    </VisualStateGroup.Transitions>
    
    <!-- States -->
</VisualStateGroup>
```

### Going to States in Code

```javascript
class CustomButton extends Button {
  onPointerEnter(e) {
    VisualStateManager.goToState(this, 'PointerOver', true);
  }
  
  onPointerLeave(e) {
    VisualStateManager.goToState(this, 'Normal', true);
  }
}
```

## Transforms

Animate transforms:

```xml
<Border>
    <Border.RenderTransform>
        <TransformGroup>
            <ScaleTransform x:Name="scaleTransform" />
            <RotateTransform x:Name="rotateTransform" />
            <TranslateTransform x:Name="translateTransform" />
        </TransformGroup>
    </Border.RenderTransform>
</Border>

<Storyboard>
    <DoubleAnimation Storyboard.TargetName="scaleTransform"
                    Storyboard.TargetProperty="ScaleX"
                    To="1.5" Duration="0:0:0.3" />
    <DoubleAnimation Storyboard.TargetName="rotateTransform"
                    Storyboard.TargetProperty="Angle"
                    To="45" Duration="0:0:0.3" />
    <DoubleAnimation Storyboard.TargetName="translateTransform"
                    Storyboard.TargetProperty="X"
                    To="50" Duration="0:0:0.3" />
</Storyboard>
```

## Keyframe Animations

Fine-grained control:

```xml
<Storyboard>
    <DoubleAnimationUsingKeyFrames Storyboard.TargetProperty="Opacity">
        <LinearDoubleKeyFrame Value="0" KeyTime="0:0:0" />
        <LinearDoubleKeyFrame Value="1" KeyTime="0:0:0.3" />
        <LinearDoubleKeyFrame Value="0.8" KeyTime="0:0:0.5" />
        <LinearDoubleKeyFrame Value="1" KeyTime="0:0:0.6" />
    </DoubleAnimationUsingKeyFrames>
</Storyboard>
```

### Keyframe Types

```xml
<!-- Linear interpolation -->
<LinearDoubleKeyFrame Value="1" KeyTime="0:0:0.5" />

<!-- Discrete (snap) -->
<DiscreteDoubleKeyFrame Value="1" KeyTime="0:0:0.5" />

<!-- Spline (bezier) -->
<SplineDoubleKeyFrame Value="1" KeyTime="0:0:0.5"
                     KeySpline="0.25,0.1,0.25,1" />

<!-- Eased -->
<EasingDoubleKeyFrame Value="1" KeyTime="0:0:0.5">
    <EasingDoubleKeyFrame.EasingFunction>
        <BounceEase />
    </EasingDoubleKeyFrame.EasingFunction>
</EasingDoubleKeyFrame>
```

## Common Animation Patterns

### Fade In

```xml
<Storyboard x:Key="FadeIn">
    <DoubleAnimation Storyboard.TargetProperty="Opacity"
                    From="0" To="1"
                    Duration="0:0:0.3">
        <DoubleAnimation.EasingFunction>
            <CubicEase EasingMode="EaseOut" />
        </DoubleAnimation.EasingFunction>
    </DoubleAnimation>
</Storyboard>
```

### Slide In From Bottom

```xml
<Storyboard x:Key="SlideInFromBottom">
    <DoubleAnimation Storyboard.TargetProperty="(Transform.TranslateY)"
                    From="50" To="0"
                    Duration="0:0:0.4">
        <DoubleAnimation.EasingFunction>
            <CubicEase EasingMode="EaseOut" />
        </DoubleAnimation.EasingFunction>
    </DoubleAnimation>
    <DoubleAnimation Storyboard.TargetProperty="Opacity"
                    From="0" To="1"
                    Duration="0:0:0.3" />
</Storyboard>
```

### Scale Pop

```xml
<Storyboard x:Key="ScalePop">
    <DoubleAnimation Storyboard.TargetProperty="(Transform.ScaleX)"
                    From="0.8" To="1"
                    Duration="0:0:0.3">
        <DoubleAnimation.EasingFunction>
            <BackEase Amplitude="0.5" EasingMode="EaseOut" />
        </DoubleAnimation.EasingFunction>
    </DoubleAnimation>
    <DoubleAnimation Storyboard.TargetProperty="(Transform.ScaleY)"
                    From="0.8" To="1"
                    Duration="0:0:0.3">
        <DoubleAnimation.EasingFunction>
            <BackEase Amplitude="0.5" EasingMode="EaseOut" />
        </DoubleAnimation.EasingFunction>
    </DoubleAnimation>
</Storyboard>
```

### Pulse

```xml
<Storyboard x:Key="Pulse" RepeatBehavior="Forever">
    <DoubleAnimation Storyboard.TargetProperty="(Transform.ScaleX)"
                    From="1" To="1.05"
                    Duration="0:0:0.5"
                    AutoReverse="True">
        <DoubleAnimation.EasingFunction>
            <SineEase EasingMode="EaseInOut" />
        </DoubleAnimation.EasingFunction>
    </DoubleAnimation>
    <DoubleAnimation Storyboard.TargetProperty="(Transform.ScaleY)"
                    From="1" To="1.05"
                    Duration="0:0:0.5"
                    AutoReverse="True">
        <DoubleAnimation.EasingFunction>
            <SineEase EasingMode="EaseInOut" />
        </DoubleAnimation.EasingFunction>
    </DoubleAnimation>
</Storyboard>
```

### Shake

```xml
<Storyboard x:Key="Shake">
    <DoubleAnimationUsingKeyFrames Storyboard.TargetProperty="(Transform.TranslateX)">
        <LinearDoubleKeyFrame Value="-10" KeyTime="0:0:0.05" />
        <LinearDoubleKeyFrame Value="10" KeyTime="0:0:0.1" />
        <LinearDoubleKeyFrame Value="-10" KeyTime="0:0:0.15" />
        <LinearDoubleKeyFrame Value="10" KeyTime="0:0:0.2" />
        <LinearDoubleKeyFrame Value="0" KeyTime="0:0:0.25" />
    </DoubleAnimationUsingKeyFrames>
</Storyboard>
```

## Programmatic Animations

Create animations in code:

```javascript
import { Storyboard, DoubleAnimation, CubicEase } from '@jsxaml/runtime';

// Create animation
const fadeIn = new DoubleAnimation({
  targetProperty: 'Opacity',
  from: 0,
  to: 1,
  duration: 300,
  easingFunction: new CubicEase({ mode: 'EaseOut' })
});

// Create storyboard
const storyboard = new Storyboard([fadeIn]);

// Run animation
storyboard.begin(element);

// Control playback
storyboard.pause();
storyboard.resume();
storyboard.stop();

// Wait for completion
await storyboard.completed;
```

## CSS Transitions Bridge

For simple property changes, CSS transitions are used automatically:

```xml
<Style Selector="Button">
    <Setter Property="Transitions">
        <Transitions>
            <DoubleTransition Property="Opacity" Duration="0:0:0.15" />
            <BrushTransition Property="Background" Duration="0:0:0.15" />
            <TransformTransition Property="Transform" Duration="0:0:0.2" />
        </Transitions>
    </Setter>
</Style>
```

## Best Practices

1. **Use easing** - Linear animations feel unnatural
2. **Keep it short** - Most animations should be 200-400ms
3. **Stagger animations** - Use BeginTime for lists
4. **Prefer transforms** - Scale, rotate, translate are GPU-accelerated
5. **Don't over-animate** - Subtle is better than flashy
6. **Provide reduced motion** - Respect user preferences
7. **Test performance** - Complex animations can cause jank

## Next Steps

- [Styling Guide](./styling.md) - Style animated controls
- [Templates Guide](./templates.md) - Animate template parts
- [Interop Guide](./interop.md) - Use CSS animations directly
