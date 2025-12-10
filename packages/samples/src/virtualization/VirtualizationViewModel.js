/**
 * Virtualization Demo ViewModel
 * Demonstrates efficient rendering of large datasets
 */
import { observable, computed, command, ObservableCollection } from '@jsxaml/runtime';

// Sample data
const firstNames = ['James', 'Mary', 'John', 'Patricia', 'Robert', 'Jennifer', 'Michael', 'Linda', 'William', 'Elizabeth', 'David', 'Barbara', 'Richard', 'Susan', 'Joseph', 'Jessica', 'Thomas', 'Sarah', 'Charles', 'Karen'];
const lastNames = ['Smith', 'Johnson', 'Williams', 'Brown', 'Jones', 'Garcia', 'Miller', 'Davis', 'Rodriguez', 'Martinez', 'Hernandez', 'Lopez', 'Gonzalez', 'Wilson', 'Anderson', 'Thomas', 'Taylor', 'Moore', 'Jackson', 'Martin'];
const departments = ['Engineering', 'Marketing', 'Sales', 'Finance', 'HR', 'Product', 'Design', 'Support', 'Operations', 'Legal'];
const statuses = ['Active', 'On Leave', 'Remote', 'Part-time', 'Contractor'];
const colors = ['#ef4444', '#f97316', '#eab308', '#22c55e', '#14b8a6', '#3b82f6', '#8b5cf6', '#ec4899', '#6366f1', '#0ea5e9'];

/**
 * Person model
 */
export class Person {
  constructor(id) {
    const firstName = firstNames[Math.floor(Math.random() * firstNames.length)];
    const lastName = lastNames[Math.floor(Math.random() * lastNames.length)];
    
    this.id = id;
    this.firstName = firstName;
    this.lastName = lastName;
    this.name = `${firstName} ${lastName}`;
    this.email = `${firstName.toLowerCase()}.${lastName.toLowerCase()}@example.com`;
    this.department = departments[Math.floor(Math.random() * departments.length)];
    this.status = statuses[Math.floor(Math.random() * statuses.length)];
    this.color = colors[Math.floor(Math.random() * colors.length)];
    this.joinedDate = new Date(2020 + Math.floor(Math.random() * 4), Math.floor(Math.random() * 12), Math.floor(Math.random() * 28) + 1);
  }
  
  get Id() { return this.id; }
  get Name() { return this.name; }
  get Email() { return this.email; }
  get Department() { return this.department; }
  get Status() { return this.status; }
  get Color() { return this.color; }
  get JoinedDate() { return this.joinedDate; }
  get Initials() { return this.firstName[0] + this.lastName[0]; }
}

/**
 * Virtualization Demo ViewModel
 */
export class VirtualizationViewModel {
  constructor() {
    // Observable state
    this.itemCount = observable(10000);
    this.scrollPosition = observable(0);
    this.renderedItems = observable(0);
    this.frameTime = observable(0);
    this.nonVirtualizedLoadTime = observable(0);
    
    // Collections
    this.items = new ObservableCollection();
    this.nonVirtualizedItems = new ObservableCollection();
    
    // Commands
    this.regenerateCommand = command(() => this.regenerate());
    this.loadNonVirtualizedCommand = command(
      () => this.loadNonVirtualized(),
      () => this.itemCount.value <= 10000 // Only allow for reasonable sizes
    );
    
    // Computed
    this.totalItemsComputed = computed(() => this.items.count);
    
    // Generate initial data
    this.generateItems(this.itemCount.value);
    
    // Track frame time
    this.trackFrameTime();
  }
  
  // --- Property Accessors ---
  
  get ItemCount() { return this.itemCount.value; }
  set ItemCount(value) {
    const count = parseInt(value, 10) || 10000;
    this.itemCount.value = count;
    this.generateItems(count);
  }
  
  get TotalItems() { return this.totalItemsComputed.value; }
  get RenderedItems() { return this.renderedItems.value; }
  get ScrollPosition() { return this.scrollPosition.value; }
  get FrameTime() { return this.frameTime.value; }
  get NonVirtualizedLoadTime() { return this.nonVirtualizedLoadTime.value; }
  
  get Items() { return this.items; }
  get NonVirtualizedItems() { return this.nonVirtualizedItems; }
  
  // --- Commands ---
  
  regenerate() {
    const start = performance.now();
    this.generateItems(this.itemCount.value);
    console.log(`Generated ${this.itemCount.value} items in ${(performance.now() - start).toFixed(1)}ms`);
  }
  
  loadNonVirtualized() {
    const count = Math.min(this.itemCount.value, 10000); // Cap at 10k for safety
    const start = performance.now();
    
    this.nonVirtualizedItems.clear();
    for (let i = 0; i < count; i++) {
      this.nonVirtualizedItems.add(new Person(i + 1));
    }
    
    this.nonVirtualizedLoadTime.value = performance.now() - start;
    console.log(`Non-virtualized load: ${count} items in ${this.nonVirtualizedLoadTime.value.toFixed(1)}ms`);
  }
  
  // --- Data Generation ---
  
  generateItems(count) {
    const start = performance.now();
    
    // Use batch update for better performance
    this.items.beginUpdate();
    this.items.clear();
    
    for (let i = 0; i < count; i++) {
      this.items.add(new Person(i + 1));
    }
    
    this.items.endUpdate();
    
    console.log(`Generated ${count} items in ${(performance.now() - start).toFixed(1)}ms`);
  }
  
  // --- Event Handlers ---
  
  OnScrollChanged(e) {
    const scrollViewer = e.source;
    const verticalOffset = scrollViewer.verticalOffset || 0;
    const scrollableHeight = scrollViewer.scrollableHeight || 1;
    
    this.scrollPosition.value = verticalOffset / scrollableHeight;
    
    // Estimate rendered items based on viewport
    const itemHeight = 60; // Approximate item height
    const viewportHeight = scrollViewer.viewportHeight || 500;
    this.renderedItems.value = Math.ceil(viewportHeight / itemHeight) + 2; // Buffer
  }
  
  // --- Performance Tracking ---
  
  trackFrameTime() {
    let lastTime = performance.now();
    let frameCount = 0;
    let totalTime = 0;
    
    const measure = () => {
      const now = performance.now();
      const delta = now - lastTime;
      lastTime = now;
      
      totalTime += delta;
      frameCount++;
      
      if (frameCount >= 60) {
        this.frameTime.value = totalTime / frameCount;
        frameCount = 0;
        totalTime = 0;
      }
      
      requestAnimationFrame(measure);
    };
    
    requestAnimationFrame(measure);
  }
}

export default VirtualizationViewModel;
