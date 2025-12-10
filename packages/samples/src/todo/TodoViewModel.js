/**
 * Todo App ViewModel
 * Demonstrates data binding, commands, and collections in JsXaml
 */
import { observable, computed, command, ObservableCollection } from '@jsxaml/runtime';

/**
 * Todo item model
 */
export class TodoItem {
  constructor(title) {
    this.id = Date.now() + Math.random();
    this.title = title;
    this.isCompleted = observable(false);
    this.createdAt = new Date();
  }
  
  get IsCompleted() {
    return this.isCompleted.value;
  }
  
  set IsCompleted(value) {
    this.isCompleted.value = value;
  }
  
  get Title() {
    return this.title;
  }
}

/**
 * Todo App ViewModel
 */
export class TodoViewModel {
  constructor() {
    // Observable properties
    this.newTodoText = observable('');
    this.filterAll = observable(true);
    this.filterActive = observable(false);
    this.filterCompleted = observable(false);
    
    // Observable collection
    this.todos = new ObservableCollection([
      new TodoItem('Learn JsXaml'),
      new TodoItem('Build an awesome app'),
      new TodoItem('Share with the world')
    ]);
    
    // Commands
    this.addTodoCommand = command(
      () => this.addTodo(),
      () => this.canAddTodo()
    );
    
    this.removeTodoCommand = command(
      (todo) => this.removeTodo(todo)
    );
    
    this.clearCompletedCommand = command(
      () => this.clearCompleted(),
      () => this.hasCompleted
    );
    
    // Computed properties
    this.filteredTodos = computed(() => this.getFilteredTodos());
    this.itemsRemaining = computed(() => this.getItemsRemaining());
    this.statusText = computed(() => this.getStatusText());
    this.hasCompletedComputed = computed(() => this.getHasCompleted());
  }
  
  // --- Property Accessors ---
  
  get NewTodoText() {
    return this.newTodoText.value;
  }
  
  set NewTodoText(value) {
    this.newTodoText.value = value;
  }
  
  get FilterAll() {
    return this.filterAll.value;
  }
  
  set FilterAll(value) {
    this.filterAll.value = value;
    if (value) {
      this.filterActive.value = false;
      this.filterCompleted.value = false;
    }
  }
  
  get FilterActive() {
    return this.filterActive.value;
  }
  
  set FilterActive(value) {
    this.filterActive.value = value;
    if (value) {
      this.filterAll.value = false;
      this.filterCompleted.value = false;
    }
  }
  
  get FilterCompleted() {
    return this.filterCompleted.value;
  }
  
  set FilterCompleted(value) {
    this.filterCompleted.value = value;
    if (value) {
      this.filterAll.value = false;
      this.filterActive.value = false;
    }
  }
  
  get FilteredTodos() {
    return this.filteredTodos.value;
  }
  
  get ItemsRemaining() {
    return this.itemsRemaining.value;
  }
  
  get StatusText() {
    return this.statusText.value;
  }
  
  get HasCompleted() {
    return this.hasCompletedComputed.value;
  }
  
  // --- Commands ---
  
  addTodo() {
    const text = this.newTodoText.value.trim();
    if (text) {
      this.todos.add(new TodoItem(text));
      this.newTodoText.value = '';
    }
  }
  
  canAddTodo() {
    return this.newTodoText.value.trim().length > 0;
  }
  
  removeTodo(todo) {
    this.todos.remove(todo);
  }
  
  clearCompleted() {
    const completed = this.todos.toArray().filter(t => t.IsCompleted);
    completed.forEach(t => this.todos.remove(t));
  }
  
  // --- Computed Helpers ---
  
  getFilteredTodos() {
    const all = this.todos.toArray();
    
    if (this.filterActive.value) {
      return all.filter(t => !t.IsCompleted);
    }
    
    if (this.filterCompleted.value) {
      return all.filter(t => t.IsCompleted);
    }
    
    return all;
  }
  
  getItemsRemaining() {
    return this.todos.toArray().filter(t => !t.IsCompleted).length;
  }
  
  getStatusText() {
    const total = this.todos.count;
    const completed = this.todos.toArray().filter(t => t.IsCompleted).length;
    return `${completed} of ${total} completed`;
  }
  
  getHasCompleted() {
    return this.todos.toArray().some(t => t.IsCompleted);
  }
  
  // --- Event Handlers ---
  
  HandleKeyDown(e) {
    if (e.key === 'Enter') {
      this.addTodo();
    }
  }
}

export default TodoViewModel;
