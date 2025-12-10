/**
 * Dashboard ViewModel
 * Demonstrates data visualization, navigation, and data grids in JsXaml
 */
import { observable, computed, command, ObservableCollection } from '@jsxaml/runtime';

/**
 * Order model
 */
export class Order {
  constructor(data) {
    this.id = data.id;
    this.customer = data.customer;
    this.product = data.product;
    this.amount = data.amount;
    this.status = data.status;
    this.date = data.date;
  }
  
  get Id() { return this.id; }
  get Customer() { return this.customer; }
  get Product() { return this.product; }
  get Amount() { return this.amount; }
  get Status() { return this.status; }
  get Date() { return this.date; }
  
  get StatusColor() {
    switch (this.status.toLowerCase()) {
      case 'completed': return '#dcfce7';
      case 'pending': return '#fef9c3';
      case 'cancelled': return '#fee2e2';
      case 'processing': return '#dbeafe';
      default: return '#f3f4f6';
    }
  }
}

/**
 * Activity item model
 */
export class ActivityItem {
  constructor(data) {
    this.icon = data.icon;
    this.title = data.title;
    this.time = data.time;
    this.color = data.color || '#e2e8f0';
  }
  
  get Icon() { return this.icon; }
  get Title() { return this.title; }
  get Time() { return this.time; }
  get Color() { return this.color; }
}

/**
 * Chart data point
 */
export class ChartDataPoint {
  constructor(label, value, maxValue = 150) {
    this.label = label;
    this.value = value;
    this.maxValue = maxValue;
  }
  
  get Label() { return this.label; }
  get Value() { return this.value; }
  get Height() { return (this.value / this.maxValue) * 180; }
}

/**
 * Dashboard ViewModel
 */
export class DashboardViewModel {
  constructor() {
    // User info
    this.userName = observable('John Doe');
    this.userRole = observable('Administrator');
    this.currentPage = observable('overview');
    
    // Metrics
    this.revenue = observable(125750);
    this.activeUsers = observable(8432);
    this.conversionRate = observable(0.0342);
    this.avgSession = observable('4m 32s');
    
    // Chart period
    this.chartPeriod = observable('Last 7 days');
    
    // Collections
    this.revenueData = new ObservableCollection(this.generateRevenueData());
    this.recentActivity = new ObservableCollection(this.generateActivity());
    this.recentOrders = new ObservableCollection(this.generateOrders());
    
    // Commands
    this.navigateCommand = command((page) => this.navigateTo(page));
    this.refreshCommand = command(() => this.refreshData());
    
    // Computed
    this.userInitialsComputed = computed(() => this.getUserInitials());
    this.firstNameComputed = computed(() => this.getFirstName());
  }
  
  // --- Property Accessors ---
  
  get UserName() { return this.userName.value; }
  set UserName(value) { this.userName.value = value; }
  
  get UserRole() { return this.userRole.value; }
  set UserRole(value) { this.userRole.value = value; }
  
  get UserInitials() { return this.userInitialsComputed.value; }
  get FirstName() { return this.firstNameComputed.value; }
  
  get Revenue() { return this.revenue.value; }
  get ActiveUsers() { return this.activeUsers.value; }
  get ConversionRate() { return this.conversionRate.value; }
  get AvgSession() { return this.avgSession.value; }
  
  get ChartPeriod() { return this.chartPeriod.value; }
  set ChartPeriod(value) { 
    this.chartPeriod.value = value;
    this.updateChartData();
  }
  
  get RevenueData() { return this.revenueData; }
  get RecentActivity() { return this.recentActivity; }
  get RecentOrders() { return this.recentOrders; }
  
  get CurrentPage() { return this.currentPage.value; }
  
  // --- Commands ---
  
  navigateTo(page) {
    this.currentPage.value = page;
    console.log(`Navigating to: ${page}`);
  }
  
  refreshData() {
    // Simulate data refresh
    this.revenue.value = this.revenue.value + Math.floor(Math.random() * 1000);
    this.activeUsers.value = this.activeUsers.value + Math.floor(Math.random() * 10);
  }
  
  // --- Computed Helpers ---
  
  getUserInitials() {
    return this.userName.value
      .split(' ')
      .map(n => n[0])
      .join('')
      .toUpperCase();
  }
  
  getFirstName() {
    return this.userName.value.split(' ')[0];
  }
  
  // --- Data Generation ---
  
  generateRevenueData() {
    const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
    return days.map(day => new ChartDataPoint(
      day,
      50 + Math.floor(Math.random() * 100)
    ));
  }
  
  generateActivity() {
    return [
      new ActivityItem({
        icon: '💰',
        title: 'New sale: $250.00',
        time: '2 minutes ago',
        color: '#dcfce7'
      }),
      new ActivityItem({
        icon: '👤',
        title: 'New user registered',
        time: '15 minutes ago',
        color: '#dbeafe'
      }),
      new ActivityItem({
        icon: '📦',
        title: 'Order #1234 shipped',
        time: '1 hour ago',
        color: '#fef9c3'
      }),
      new ActivityItem({
        icon: '⭐',
        title: 'New 5-star review',
        time: '3 hours ago',
        color: '#fce7f3'
      }),
      new ActivityItem({
        icon: '🔔',
        title: 'Server alert resolved',
        time: '5 hours ago',
        color: '#e2e8f0'
      })
    ];
  }
  
  generateOrders() {
    return [
      new Order({
        id: 'ORD-001',
        customer: 'Alice Johnson',
        product: 'Premium Plan',
        amount: 299.00,
        status: 'Completed',
        date: new Date(2024, 0, 15)
      }),
      new Order({
        id: 'ORD-002',
        customer: 'Bob Smith',
        product: 'Basic Plan',
        amount: 99.00,
        status: 'Processing',
        date: new Date(2024, 0, 14)
      }),
      new Order({
        id: 'ORD-003',
        customer: 'Carol Williams',
        product: 'Enterprise Plan',
        amount: 999.00,
        status: 'Pending',
        date: new Date(2024, 0, 13)
      }),
      new Order({
        id: 'ORD-004',
        customer: 'David Brown',
        product: 'Premium Plan',
        amount: 299.00,
        status: 'Completed',
        date: new Date(2024, 0, 12)
      }),
      new Order({
        id: 'ORD-005',
        customer: 'Eve Davis',
        product: 'Basic Plan',
        amount: 99.00,
        status: 'Cancelled',
        date: new Date(2024, 0, 11)
      })
    ];
  }
  
  updateChartData() {
    // Update chart based on selected period
    this.revenueData.clear();
    const data = this.generateRevenueData();
    data.forEach(d => this.revenueData.add(d));
  }
}

export default DashboardViewModel;
