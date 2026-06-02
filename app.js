// BudgetBloom App - Complete with Pay Tracking & Multiple Jobs
class BudgetBloom {
    constructor() {
        this.currentPage = 'dashboard';
        this.currentTheme = 'glam';
        this.currentProfile = 'student';
        this.selectedColor = '#FF69B4';
        this.selectedDate = new Date();
        this.items = this.loadItems();
        this.jobs = this.loadJobs();
        this.hoursLog = this.loadHoursLog();
        this.init();
    }
    
    categories = {
        'student': ['Tuition', 'Books', 'Meal Plan', 'Housing', 'Transport', 'Entertainment', 'Part-time Income', 'Scholarship'],
        'working-student': ['Tuition', 'Books', 'Meal Plan', 'Housing', 'Transport', 'Entertainment', 'Work Shift', 'Paycheck', 'Work Expense', 'Scholarship'],
        'parent': ['Rent/Mortgage', 'Groceries', 'Kids Activities', 'Medical', 'School Fees', 'Utilities', 'Transport', 'Family Income', 'Childcare'],
        'working-parent': ['Rent/Mortgage', 'Groceries', 'Kids Activities', 'Medical', 'School Fees', 'Utilities', 'Transport', 'Family Income', 'Childcare', 'Tuition', 'Books', 'Work Shift', 'Paycheck', 'Work Expense']
    };
    
    init() {
        this.setupEventListeners();
        this.renderPage();
        this.updateTheme();
    }
    
    setupEventListeners() {
        document.querySelectorAll('.nav-btn').forEach(btn => {
            btn.addEventListener('click', () => this.navigate(btn.dataset.page));
        });
        
        document.getElementById('themeToggle').addEventListener('click', () => this.toggleTheme());
        
        document.getElementById('profileSelect').addEventListener('change', (e) => {
            this.currentProfile = e.target.value;
            this.renderPage();
        });
        
        document.getElementById('fab').addEventListener('click', () => this.openModal());
        
        document.getElementById('modalClose').addEventListener('click', () => this.closeModal());
        document.getElementById('cancelBtn').addEventListener('click', () => this.closeModal());
        document.getElementById('modal').addEventListener('click', (e) => {
            if (e.target === document.getElementById('modal')) this.closeModal();
        });
        
        document.getElementById('itemForm').addEventListener('submit', (e) => this.addItem(e));
        
        document.querySelectorAll('.color-option').forEach(option => {
            option.addEventListener('click', () => {
                document.querySelectorAll('.color-option').forEach(o => o.classList.remove('selected'));
                option.classList.add('selected');
                this.selectedColor = option.dataset.color;
            });
        });
        
        document.getElementById('itemType').addEventListener('change', () => this.updateCategories());
    }
    
    navigate(page) {
        this.currentPage = page;
        document.querySelectorAll('.nav-btn').forEach(btn => {
            btn.classList.toggle('active', btn.dataset.page === page);
        });
        this.renderPage();
    }
    
    toggleTheme() {
        this.currentTheme = this.currentTheme === 'glam' ? 'hero' : 'glam';
        document.body.setAttribute('data-theme', this.currentTheme);
        document.getElementById('themeToggle').textContent = this.currentTheme === 'glam' ? '🌸 Glam' : '🦸 Hero';
        const metaTheme = document.querySelector('meta[name="theme-color"]');
        metaTheme.content = this.currentTheme === 'glam' ? '#FF69B4' : '#1a1a2e';
    }
    
    updateTheme() {
        document.body.setAttribute('data-theme', this.currentTheme);
    }
    
    renderPage() {
        const content = document.getElementById('content');
        content.innerHTML = '';
        
        switch(this.currentPage) {
            case 'dashboard':
                this.renderDashboard(content);
                break;
            case 'calendar':
                this.renderCalendar(content);
                break;
            case 'insights':
                this.renderInsights(content);
                break;
            case 'settings':
                this.renderSettings(content);
                break;
        }
    }
    
    // ===== DATA PERSISTENCE =====
    
    loadItems() {
        try { return JSON.parse(localStorage.getItem('budgetbloom_items') || '[]'); } catch { return []; }
    }
    
    saveItems() {
        localStorage.setItem('budgetbloom_items', JSON.stringify(this.items));
    }
    
    loadJobs() {
        try { return JSON.parse(localStorage.getItem('budgetbloom_jobs') || '[]'); } catch { return []; }
    }
    
    saveJobs() {
        localStorage.setItem('budgetbloom_jobs', JSON.stringify(this.jobs));
    }
    
    loadHoursLog() {
        try { return JSON.parse(localStorage.getItem('budgetbloom_hours') || '[]'); } catch { return []; }
    }
    
    saveHoursLog() {
        localStorage.setItem('budgetbloom_hours', JSON.stringify(this.hoursLog));
    }
    
    // ===== PAY CALCULATIONS =====
    
    calculateJobPay(job) {
        const now = new Date();
        const currentWeekStart = new Date(now);
        currentWeekStart.setDate(now.getDate() - now.getDay());
        currentWeekStart.setHours(0, 0, 0, 0);
        
        const jobHours = this.hoursLog
            .filter(entry => entry.jobId === job.id && new Date(entry.date) >= currentWeekStart)
            .reduce((sum, entry) => sum + entry.hours, 0);
        
        const regularHours = Math.min(jobHours, 40);
        const overtimeHours = job.trackOvertime ? Math.max(0, jobHours - 40) : 0;
        
        let grossPay;
        if (job.payType === 'hourly') {
            const regularPay = regularHours * job.hourlyRate;
            const overtimePay = overtimeHours * job.hourlyRate * 1.5;
            grossPay = regularPay + overtimePay;
        } else {
            grossPay = job.salaryAmount / (job.schedule === 'weekly' ? 52 : job.schedule === 'bi-weekly' ? 26 : job.schedule === 'semi-monthly' ? 24 : 12);
        }
        
        // Calculate deductions
        let totalDeductions = 0;
        if (job.deductions) {
            job.deductions.forEach(ded => {
                if (ded.type === 'percentage') {
                    totalDeductions += grossPay * (ded.value / 100);
                } else {
                    totalDeductions += ded.value;
                }
            });
        }
        
        const netPay = grossPay - totalDeductions;
        
        return { jobHours, regularHours, overtimeHours, grossPay, totalDeductions, netPay };
    }
    
    getNextPayDate(job) {
        const now = new Date();
        const schedule = job.schedule;
        
        switch(schedule) {
            case 'weekly': {
                const payDay = parseInt(job.payDay) || 5;
                const daysUntilPay = (payDay - now.getDay() + 7) % 7;
                const nextPay = new Date(now);
                nextPay.setDate(now.getDate() + daysUntilPay);
                return nextPay;
            }
            case 'bi-weekly': {
                const payDay = parseInt(job.payDay) || 5;
                const daysUntilPay = (payDay - now.getDay() + 7) % 7;
                const nextPay = new Date(now);
                nextPay.setDate(now.getDate() + daysUntilPay);
                return nextPay;
            }
            case 'semi-monthly': {
                const dayOfMonth = now.getDate();
                if (dayOfMonth <= 15) {
                    const nextPay = new Date(now.getFullYear(), now.getMonth(), 15);
                    if (nextPay < now) return new Date(now.getFullYear(), now.getMonth() + 1, 1);
                    return nextPay;
                } else {
                    return new Date(now.getFullYear(), now.getMonth() + 1, 1);
                }
            }
            case 'monthly': {
                const payDayOfMonth = parseInt(job.payDayOfMonth) || 1;
                const nextPay = new Date(now.getFullYear(), now.getMonth(), payDayOfMonth);
                if (nextPay < now) nextPay.setMonth(nextPay.getMonth() + 1);
                return nextPay;
            }
            default: return null;
        }
    }
    
    // ===== RENDERERS =====
    
    renderDashboard(container) {
        const monthItems = this.getMonthItems();
        const totalIncome = monthItems.filter(i => i.type === 'income').reduce((sum, i) => sum + i.amount, 0);
        const totalExpense = monthItems.filter(i => i.type === 'expense').reduce((sum, i) => sum + i.amount, 0);
        const balance = totalIncome - totalExpense;
        
        let html = '';
        
        // Jobs preview
        if (this.jobs.length > 0) {
            html += this.renderJobsPreview();
        }
        
        html += `
            <div class="card">
                <div class="summary-grid">
                    <div class="summary-item">
                        <div class="summary-label">Income</div>
                        <div class="summary-value">$${totalIncome.toFixed(2)}</div>
                    </div>
                    <div class="summary-item">
                        <div class="summary-label">Expenses</div>
                        <div class="summary-value negative">$${totalExpense.toFixed(2)}</div>
                    </div>
                    <div class="summary-item" style="grid-column: span 2;">
                        <div class="summary-label">Balance</div>
                        <div class="summary-value ${balance >= 0 ? '' : 'negative'}">$${balance.toFixed(2)}</div>
                    </div>
                </div>
            </div>
            
            <div class="card">
                <div class="card-title">This Month's Items</div>
                <div class="items-list">
                    ${monthItems.length === 0 ? '<p style="text-align:center;color:var(--text-light);padding:20px;">No items yet. Tap + to add!</p>' : ''}
                    ${monthItems.map(item => this.renderItem(item)).join('')}
                </div>
            </div>
        `;
        
        if (this.jobs.length > 0) {
            html += this.renderPayInsights();
        }
        
        container.innerHTML = html;
    }
    
    renderJobsPreview() {
        let html = '';
        
        this.jobs.forEach(job => {
            const payInfo = this.calculateJobPay(job);
            const nextPayDate = this.getNextPayDate(job);
            const daysUntil = nextPayDate ? Math.ceil((nextPayDate - new Date()) / (1000 * 60 * 60 * 24)) : null;
            
            html += `
                <div class="card">
                    <div class="card-title">💰 ${job.name}</div>
                    
                    ${nextPayDate ? `
                        <div style="margin-bottom: 12px;">
                            <div style="font-size: 14px; color: var(--text-light);">Next paycheck</div>
                            <div style="font-size: 18px; font-weight: 700; color: var(--primary);">
                                ${nextPayDate.toLocaleDateString()} ${daysUntil !== null ? `(${daysUntil} days)` : ''}
                            </div>
                        </div>
                    ` : ''}
                    
                    <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px;">
                        ${job.payType === 'hourly' ? `
                            <div class="summary-item">
                                <div class="summary-label">Hours This Week</div>
                                <div class="summary-value">${payInfo.jobHours.toFixed(1)}</div>
                            </div>
                            ${payInfo.overtimeHours > 0 ? `
                                <div class="summary-item">
                                    <div class="summary-label">Overtime</div>
                                    <div class="summary-value" style="color: var(--accent);">${payInfo.overtimeHours.toFixed(1)}</div>
                                </div>
                            ` : '<div></div>'}
                        ` : `
                            <div class="summary-item">
                                <div class="summary-label">Pay Period</div>
                                <div class="summary-value">${job.schedule}</div>
                            </div>
                            <div></div>
                        `}
                        
                        <div class="summary-item">
                            <div class="summary-label">Gross Pay</div>
                            <div class="summary-value">$${payInfo.grossPay.toFixed(2)}</div>
                        </div>
                        <div class="summary-item">
                            <div class="summary-label">Est. Net Pay</div>
                            <div class="summary-value" style="color: var(--success);">$${payInfo.netPay.toFixed(2)}</div>
                        </div>
                    </div>
                    
                    <button class="btn btn-secondary" style="margin-top: 12px;" onclick="app.openHoursModal(${job.id})">
                        ⏰ Log Hours for ${job.name}
                    </button>
                </div>
            `;
        });
        
        return html;
    }
    
    renderPayInsights() {
        const insights = [];
        
        this.jobs.forEach(job => {
            const payInfo = this.calculateJobPay(job);
            
            if (payInfo.overtimeHours > 0) {
                insights.push(`<strong>${job.name}</strong>: You're working <span class="insight-highlight">${payInfo.overtimeHours.toFixed(1)} overtime hours</span> this week!`);
            }
            
            const thisMonthHours = this.hoursLog
                .filter(entry => entry.jobId === job.id)
                .filter(entry => {
                    const entryDate = new Date(entry.date);
                    const now = new Date();
                    return entryDate.getMonth() === now.getMonth() && entryDate.getFullYear() === now.getFullYear();
                })
                .reduce((sum, entry) => sum + entry.hours, 0);
            
            if (thisMonthHours > 0) {
                insights.push(`<strong>${job.name}</strong>: You've logged <span class="insight-highlight">${thisMonthHours.toFixed(1)} hours</span> this month.`);
            }
        });
        
        if (insights.length === 0) return '';
        
        return `
            <div class="card">
                <div class="card-title">💡 Pay Insights</div>
                ${insights.map(insight => `
                    <div class="insight-card">
                        <div class="insight-text">${insight}</div>
                    </div>
                `).join('')}
            </div>
        `;
    }
    
    renderItem(item) {
        return `
            <div class="item" style="border-left-color: ${item.color}">
                <div class="item-info">
                    <div class="item-title">${item.title}</div>
                    <div class="item-category">${item.category} • ${new Date(item.date).toLocaleDateString()}</div>
                </div>
                <div class="item-amount ${item.type}">
                    ${item.type === 'income' ? '+' : '-'}$${item.amount.toFixed(2)}
                </div>
            </div>
        `;
    }
    
    renderCalendar(container) {
        const year = this.selectedDate.getFullYear();
        const month = this.selectedDate.getMonth();
        const firstDay = new Date(year, month, 1).getDay();
        const daysInMonth = new Date(year, month + 1, 0).getDate();
        const today = new Date();
        
        let calendarHTML = `
            <div class="card">
                <div class="calendar-header">
                    <button class="calendar-nav" onclick="app.prevMonth()">‹</button>
                    <h3>${this.selectedDate.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}</h3>
                    <button class="calendar-nav" onclick="app.nextMonth()">›</button>
                </div>
                <div class="calendar-grid">
                    ${['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].map(d => `<div class="calendar-day-header">${d}</div>`).join('')}
        `;
        
        for (let i = 0; i < firstDay; i++) {
            calendarHTML += '<div></div>';
        }
        
        for (let day = 1; day <= daysInMonth; day++) {
            const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
            const dayItems = this.items.filter(item => item.date === dateStr);
            const isToday = today.getDate() === day && today.getMonth() === month && today.getFullYear() === year;
            
            calendarHTML += `
                <div class="calendar-day ${isToday ? 'today' : ''} ${dayItems.length > 0 ? 'has-items' : ''}"
                     onclick="app.selectDate('${dateStr}')">
                    ${day}
                </div>
            `;
        }
        
        calendarHTML += '</div></div>';
        
        const selectedItems = this.items.filter(item => {
            const itemDate = new Date(item.date);
            return itemDate.getMonth() === month && itemDate.getFullYear() === year;
        });
        
        if (selectedItems.length > 0) {
            calendarHTML += `
                <div class="card">
                    <div class="card-title">Items this month</div>
                    <div class="items-list">
                        ${selectedItems.map(item => this.renderItem(item)).join('')}
                    </div>
                </div>
            `;
        }
        
        container.innerHTML = calendarHTML;
    }
    
    renderInsights(container) {
        const monthItems = this.getMonthItems();
        const insights = this.generateInsights(monthItems);
        
        let html = '';
        
        if (this.jobs.length > 0) {
            const payInsightsHtml = this.renderPayInsights();
            if (payInsightsHtml) html += payInsightsHtml;
        }
        
        html += `
            <div class="card">
                <div class="card-title">💡 Smart Insights</div>
                ${insights.length === 0 ? '<p style="color:var(--text-light);">Add more items to get personalized insights!</p>' : ''}
                ${insights.map(insight => `
                    <div class="insight-card">
                        <div class="insight-text">${insight}</div>
                    </div>
                `).join('')}
            </div>
            
            <div class="card">
                <div class="card-title">📊 Spending by Category</div>
                ${this.renderCategoryBreakdown(monthItems)}
            </div>
        `;
        
        container.innerHTML = html;
    }
    
    generateInsights(items) {
        const insights = [];
        const totalIncome = items.filter(i => i.type === 'income').reduce((sum, i) => sum + i.amount, 0);
        const totalExpense = items.filter(i => i.type === 'expense').reduce((sum, i) => sum + i.amount, 0);
        const balance = totalIncome - totalExpense;
        
        if (balance < 0) {
            insights.push(`You're spending <span class="insight-highlight">$${Math.abs(balance).toFixed(2)}</span> more than you earn this month. Consider reviewing non-essential expenses.`);
        } else if (balance > 0) {
            insights.push(`Great! You have <span class="insight-highlight">$${balance.toFixed(2)}</span> left after expenses. Consider saving this amount.`);
        }
        
        const expensesByCategory = {};
        items.filter(i => i.type === 'expense').forEach(item => {
            expensesByCategory[item.category] = (expensesByCategory[item.category] || 0) + item.amount;
        });
        
        const maxCategory = Object.entries(expensesByCategory).sort((a, b) => b[1] - a[1])[0];
        if (maxCategory) {
            insights.push(`Your biggest spending category is <span class="insight-highlight">${maxCategory[0]}</span> at $${maxCategory[1].toFixed(2)}.`);
        }
        
        const upcoming = items.filter(i => {
            const dueDate = new Date(i.date);
            const diff = (dueDate - new Date()) / (1000 * 60 * 60 * 24);
            return diff > 0 && diff <= 7 && i.type === 'expense';
        });
        
        if (upcoming.length > 0) {
            const upcomingTotal = upcoming.reduce((sum, i) => sum + i.amount, 0);
            insights.push(`You have <span class="insight-highlight">${upcoming.length} bills</span> due in the next 7 days totaling $${upcomingTotal.toFixed(2)}.`);
        }
        
        return insights;
    }
    
    renderCategoryBreakdown(items) {
        const expensesByCategory = {};
        items.filter(i => i.type === 'expense').forEach(item => {
            expensesByCategory[item.category] = (expensesByCategory[item.category] || 0) + item.amount;
        });
        
        const total = Object.values(expensesByCategory).reduce((sum, val) => sum + val, 0);
        
        if (total === 0) return '<p style="color:var(--text-light);">No expenses recorded yet.</p>';
        
        return Object.entries(expensesByCategory)
            .sort((a, b) => b[1] - a[1])
            .map(([category, amount]) => {
                const percentage = ((amount / total) * 100).toFixed(1);
                return `
                    <div style="margin-bottom: 12px;">
                        <div style="display: flex; justify-content: space-between; margin-bottom: 4px;">
                            <span>${category}</span>
                            <span>$${amount.toFixed(2)} (${percentage}%)</span>
                        </div>
                        <div style="background: var(--bg); border-radius: 8px; height: 8px; overflow: hidden;">
                            <div style="background: var(--primary); height: 100%; width: ${percentage}%; border-radius: 8px;"></div>
                        </div>
                    </div>
                `;
            }).join('');
    }
    
    renderSettings(container) {
        container.innerHTML = `
            <div class="card">
                <div class="card-title">Profile</div>
                <p style="margin-bottom: 16px; color: var(--text-light);">Current: ${this.currentProfile.replace('-', ' ').replace(/\b\w/g, l => l.toUpperCase())}</p>
                <p style="font-size: 14px; color: var(--text-light);">Categories: ${this.categories[this.currentProfile].join(', ')}</p>
            </div>
            
            <div class="card">
                <div class="card-title">💰 Jobs (${this.jobs.length})</div>
                ${this.jobs.length === 0 ? '<p style="color: var(--text-light); font-size: 14px; margin-bottom: 12px;">No jobs added yet. Add your first job to track pay.</p>' : ''}
                ${this.jobs.map(job => `
                    <div style="display: flex; justify-content: space-between; align-items: center; padding: 8px 0; border-bottom: 1px solid var(--bg);">
                        <div>
                            <div style="font-weight: 600;">${job.name}</div>
                            <div style="font-size: 12px; color: var(--text-light);">${job.payType === 'hourly' ? '$' + job.hourlyRate + '/hr' : '$' + job.salaryAmount + '/year'} • ${job.schedule}</div>
                        </div>
                        <button onclick="app.deleteJob(${job.id})" style="background: none; border: none; color: var(--danger); font-size: 18px; cursor: pointer;">🗑️</button>
                    </div>
                `).join('')}
                <button class="btn btn-primary" style="margin-top: 12px;" onclick="app.openJobModal()">➕ Add Job</button>
            </div>
            
            <div class="card">
                <div class="card-title">Data</div>
                <button class="btn btn-secondary" onclick="app.exportData()">📤 Export Data (JSON)</button>
                <button class="btn btn-secondary" onclick="app.importData()">📥 Import Data</button>
                <input type="file" id="importFile" accept=".json" style="display: none;" onchange="app.handleImport(event)">
                <button class="btn btn-secondary" style="color: var(--danger);" onclick="app.clearAllData()">🗑️ Clear All Data</button>
            </div>
            
            <div class="card">
                <div class="card-title">About</div>
                <p style="color: var(--text-light); font-size: 14px;">BudgetBloom v1.0</p>
                <p style="color: var(--text-light); font-size: 14px;">Built for students, working students, parents, and working student/parents.</p>
            </div>
        `;
    }
    
    // ===== MODALS =====
    
    openJobModal(jobId = null) {
        const job = jobId ? this.jobs.find(j => j.id === jobId) : null;
        const isEdit = !!job;
        
        const modal = document.createElement('div');
        modal.className = 'modal-overlay active';
        modal.id = 'jobModal';
        modal.innerHTML = `
            <div class="modal">
                <div class="modal-header">
                    <h2 class="modal-title">${isEdit ? 'Edit' : 'Add'} Job</h2>
                    <button class="modal-close" onclick="app.closeJobModal()">&times;</button>
                </div>
                <form id="jobForm" onsubmit="app.saveJob(event, ${jobId || 'null'})">
                    <div class="form-group">
                        <label class="form-label">Job Name</label>
                        <input type="text" class="form-input" id="jobName" required placeholder="e.g., Target, Uber, Teaching" value="${job ? job.name : ''}">
                    </div>
                    
                    <div class="form-group">
                        <label class="form-label">Pay Type</label>
                        <select class="form-select" id="jobPayType" onchange="app.toggleJobPayType()">
                            <option value="hourly" ${job && job.payType === 'hourly' ? 'selected' : ''}>Hourly</option>
                            <option value="salary" ${job && job.payType === 'salary' ? 'selected' : ''}>Salary</option>
                        </select>
                    </div>
                    
                    <div id="jobHourlyFields">
                        <div class="form-group">
                            <label class="form-label">Hourly Rate ($)</label>
                            <input type="number" class="form-input" id="jobHourlyRate" step="0.01" placeholder="15.00" value="${job ? job.hourlyRate : ''}">
                        </div>
                    </div>
                    
                    <div id="jobSalaryFields" style="display: none;">
                        <div class="form-group">
                            <label class="form-label">Annual Salary ($)</label>
                            <input type="number" class="form-input" id="jobSalaryAmount" step="0.01" placeholder="50000" value="${job ? job.salaryAmount : ''}">
                        </div>
                    </div>
                    
                    <div class="form-group">
                        <label class="form-label">Pay Schedule</label>
                        <select class="form-select" id="jobSchedule" onchange="app.updateJobScheduleOptions()">
                            <option value="weekly" ${job && job.schedule === 'weekly' ? 'selected' : ''}>Weekly</option>
                            <option value="bi-weekly" ${job && job.schedule === 'bi-weekly' ? 'selected' : ''}>Bi-weekly</option>
                            <option value="semi-monthly" ${job && job.schedule === 'semi-monthly' ? 'selected' : ''}>Semi-monthly (1st & 15th)</option>
                            <option value="monthly" ${job && job.schedule === 'monthly' ? 'selected' : ''}>Monthly</option>
                        </select>
                    </div>
                    
                    <div id="jobScheduleOptions">
                        <div class="form-group">
                            <label class="form-label">Pay Day</label>
                            <select class="form-select" id="jobPayDay">
                                <option value="1" ${job && job.payDay === '1' ? 'selected' : ''}>Monday</option>
                                <option value="2" ${job && job.payDay === '2' ? 'selected' : ''}>Tuesday</option>
                                <option value="3" ${job && job.payDay === '3' ? 'selected' : ''}>Wednesday</option>
                                <option value="4" ${job && job.payDay === '4' ? 'selected' : ''}>Thursday</option>
                                <option value="5" ${job && job.payDay === '5' ? 'selected' : ''}>Friday</option>
                            </select>
                        </div>
                    </div>
                    
                    <div class="form-group">
                        <label class="form-label">
                            <input type="checkbox" id="jobTrackOvertime" ${job && job.trackOvertime ? 'checked' : ''}> Track overtime (1.5x after 40hrs/week)
                        </label>
                    </div>
                    
                    <div class="form-group">
                        <label class="form-label">Deductions</label>
                        <div id="deductionsList">
                            ${job && job.deductions ? job.deductions.map((ded, idx) => `
                                <div class="deduction-row" style="display: flex; gap: 8px; margin-bottom: 8px;">
                                    <input type="text" class="form-input" style="flex: 2;" placeholder="Name (e.g., Federal Tax)" value="${ded.name}" data-ded-name="${idx}">
                                    <input type="number" class="form-input" style="flex: 1;" placeholder="Value" value="${ded.value}" data-ded-value="${idx}">
                                    <select class="form-select" style="flex: 1;" data-ded-type="${idx}">
                                        <option value="percentage" ${ded.type === 'percentage' ? 'selected' : ''}>%</option>
                                        <option value="fixed" ${ded.type === 'fixed' ? 'selected' : ''}>$</option>
                                    </select>
                                    <button type="button" onclick="this.parentElement.remove()" style="background: none; border: none; color: var(--danger); cursor: pointer;">✕</button>
                                </div>
                            `).join('') : ''}
                        </div>
                        <button type="button" class="btn btn-secondary" onclick="app.addDeductionRow()">+ Add Deduction</button>
                    </div>
                    
                    <button type="submit" class="btn btn-primary">${isEdit ? 'Update' : 'Add'} Job</button>
                    <button type="button" class="btn btn-secondary" onclick="app.closeJobModal()">Cancel</button>
                </form>
            </div>
        `;
        document.body.appendChild(modal);
        
        if (job) {
            this.toggleJobPayType();
            this.updateJobScheduleOptions();
        }
    }
    
    closeJobModal() {
        const modal = document.getElementById('jobModal');
        if (modal) modal.remove();
    }
    
    toggleJobPayType() {
        const type = document.getElementById('jobPayType').value;
        document.getElementById('jobHourlyFields').style.display = type === 'hourly' ? 'block' : 'none';
        document.getElementById('jobSalaryFields').style.display = type === 'salary' ? 'block' : 'none';
    }
    
    updateJobScheduleOptions() {
        const schedule = document.getElementById('jobSchedule').value;
        const container = document.getElementById('jobScheduleOptions');
        
        if (schedule === 'semi-monthly') {
            container.innerHTML = `
                <div class="form-group">
                    <label class                    <label class="form-label">Pay Days</label>
                    <p style="font-size: 14px; color: var(--text-light);">1st and 15th of each month</p>
                </div>
            `;
        } else if (schedule === 'monthly') {
            container.innerHTML = `
                <div class="form-group">
                    <label class="form-label">Pay Day of Month</label>
                    <input type="number" class="form-input" id="jobPayDayOfMonth" min="1" max="31" value="1" placeholder="1">
                </div>
            `;
        } else {
            container.innerHTML = `
                <div class="form-group">
                    <label class="form-label">Pay Day</label>
                    <select class="form-select" id="jobPayDay">
                        <option value="1">Monday</option>
                        <option value="2">Tuesday</option>
                        <option value="3">Wednesday</option>
                        <option value="4">Thursday</option>
                        <option value="5">Friday</option>
                    </select>
                </div>
            `;
        }
    }
    
    addDeductionRow() {
        const container = document.getElementById('deductionsList');
        const idx = container.children.length;
        const row = document.createElement('div');
        row.className = 'deduction-row';
        row.style.cssText = 'display: flex; gap: 8px; margin-bottom: 8px;';
        row.innerHTML = `
            <input type="text" class="form-input" style="flex: 2;" placeholder="Name (e.g., Federal Tax)" data-ded-name="${idx}">
            <input type="number" class="form-input" style="flex: 1;" placeholder="Value" data-ded-value="${idx}">
            <select class="form-select" style="flex: 1;" data-ded-type="${idx}">
                <option value="percentage">%</option>
                <option value="fixed">$</option>
            </select>
            <button type="button" onclick="this.parentElement.remove()" style="background: none; border: none; color: var(--danger); cursor: pointer;">✕</button>
        `;
        container.appendChild(row);
    }
    
    saveJob(e, jobId) {
        e.preventDefault();
        
        const deductions = [];
        document.querySelectorAll('.deduction-row').forEach(row => {
            const name = row.querySelector('[data-ded-name]')?.value;
            const value = parseFloat(row.querySelector('[data-ded-value]')?.value);
            const type = row.querySelector('[data-ded-type]')?.value;
            if (name && value) {
                deductions.push({ name, value, type });
            }
        });
        
        const jobData = {
            id: jobId || Date.now(),
            name: document.getElementById('jobName').value,
            payType: document.getElementById('jobPayType').value,
            hourlyRate: parseFloat(document.getElementById('jobHourlyRate')?.value) || 0,
            salaryAmount: parseFloat(document.getElementById('jobSalaryAmount')?.value) || 0,
            schedule: document.getElementById('jobSchedule').value,
            trackOvertime: document.getElementById('jobTrackOvertime').checked,
            payDay: document.getElementById('jobPayDay')?.value || '1',
            payDayOfMonth: document.getElementById('jobPayDayOfMonth')?.value || '1',
            deductions: deductions
        };
        
        if (jobId) {
            const idx = this.jobs.findIndex(j => j.id === jobId);
            if (idx >= 0) this.jobs[idx] = jobData;
        } else {
            this.jobs.push(jobData);
        }
        
        this.saveJobs();
        this.closeJobModal();
        this.renderPage();
        this.showToast(jobId ? 'Job updated! 💼' : 'Job added! 💼');
    }
    
    deleteJob(jobId) {
        if (confirm('Delete this job? All hours logged for this job will remain but won\'t be linked.')) {
            this.jobs = this.jobs.filter(j => j.id !== jobId);
            this.saveJobs();
            this.renderPage();
            this.showToast('Job deleted');
        }
    }
    
    openHoursModal(jobId = null) {
        const modal = document.createElement('div');
        modal.className = 'modal-overlay active';
        modal.id = 'hoursModal';
        modal.innerHTML = `
            <div class="modal">
                <div class="modal-header">
                    <h2 class="modal-title">Log Hours</h2>
                    <button class="modal-close" onclick="app.closeHoursModal()">&times;</button>
                </div>
                <form id="hoursForm" onsubmit="app.logHours(event)">
                    <div class="form-group">
                        <label class="form-label">Job</label>
                        <select class="form-select" id="hoursJobId">
                            ${this.jobs.map(job => `<option value="${job.id}" ${jobId === job.id ? 'selected' : ''}>${job.name}</option>`).join('')}
                        </select>
                    </div>
                    
                    <div class="form-group">
                        <label class="form-label">Date</label>
                        <input type="date" class="form-input" id="hoursDate" required value="${new Date().toISOString().split('T')[0]}">
                    </div>
                    
                    <div class="form-group">
                        <label class="form-label">Hours Worked</label>
                        <input type="number" class="form-input" id="hoursWorked" step="0.25" min="0" max="24" required placeholder="8.0">
                    </div>
                    
                    <div class="form-group">
                        <label class="form-label">Notes (optional)</label>
                        <input type="text" class="form-input" id="hoursNotes" placeholder="Overtime shift, holiday pay, etc.">
                    </div>
                    
                    <button type="submit" class="btn btn-primary">Log Hours</button>
                    <button type="button" class="btn btn-secondary" onclick="app.closeHoursModal()">Cancel</button>
                </form>
                
                <div style="margin-top: 20px;">
                    <div class="card-title">Recent Entries</div>
                    ${this.renderRecentHours()}
                </div>
            </div>
        `;
        document.body.appendChild(modal);
    }
    
    closeHoursModal() {
        const modal = document.getElementById('hoursModal');
        if (modal) modal.remove();
    }
    
    logHours(e) {
        e.preventDefault();
        
        const entry = {
            id: Date.now(),
            jobId: parseInt(document.getElementById('hoursJobId').value),
            date: document.getElementById('hoursDate').value,
            hours: parseFloat(document.getElementById('hoursWorked').value),
            notes: document.getElementById('hoursNotes').value || ''
        };
        
        this.hoursLog.push(entry);
        this.saveHoursLog();
        this.closeHoursModal();
        this.renderPage();
        this.showToast(`Logged ${entry.hours} hours! ⏰`);
    }
    
    renderRecentHours() {
        const recent = this.hoursLog.slice(-5).reverse();
        if (recent.length === 0) return '<p style="color: var(--text-light); font-size: 14px;">No hours logged yet</p>';
        
        return recent.map(entry => {
            const job = this.jobs.find(j => j.id === entry.jobId);
            return `
                <div class="item" style="border-left-color: var(--primary); margin-bottom: 8px;">
                    <div class="item-info">
                        <div class="item-title">${entry.hours} hours ${job ? '@ ' + job.name : ''}</div>
                        <div class="item-category">${new Date(entry.date).toLocaleDateString()} ${entry.notes ? '• ' + entry.notes : ''}</div>
                    </div>
                </div>
            `;
        }).join('');
    }
    
    // ===== EXISTING METHODS =====
    
    updateCategories() {
        const type = document.getElementById('itemType').value;
        const select = document.getElementById('itemCategory');
        const cats = this.categories[this.currentProfile];
        
        const incomeCats = ['Part-time Income', 'Paycheck', 'Family Income', 'Scholarship', 'Work Shift'];
        const filtered = type === 'income' 
            ? cats.filter(c => incomeCats.includes(c) || c.toLowerCase().includes('income'))
            : cats.filter(c => !incomeCats.includes(c));
        
        select.innerHTML = filtered.map(c => `<option value="${c}">${c}</option>`).join('');
    }
    
    openModal() {
        document.getElementById('modal').classList.add('active');
        document.getElementById('itemDate').value = new Date().toISOString().split('T')[0];
        this.updateCategories();
    }
    
    closeModal() {
        document.getElementById('modal').classList.remove('active');
        document.getElementById('itemForm').reset();
    }
    
    addItem(e) {
        e.preventDefault();
        
        const item = {
            id: Date.now(),
            title: document.getElementById('itemTitle').value,
            amount: parseFloat(document.getElementById('itemAmount').value),
            type: document.getElementById('itemType').value,
            category: document.getElementById('itemCategory').value,
            date: document.getElementById('itemDate').value,
            color: this.selectedColor,
            recurring: document.getElementById('itemRecurring').checked,
            profile: this.currentProfile
        };
        
        this.items.push(item);
        this.saveItems();
        this.closeModal();
        this.renderPage();
        this.showToast('Item added! ✨');
    }
    
    prevMonth() {
        this.selectedDate.setMonth(this.selectedDate.getMonth() - 1);
        this.renderPage();
    }
    
    nextMonth() {
        this.selectedDate.setMonth(this.selectedDate.getMonth() + 1);
        this.renderPage();
    }
    
    selectDate(dateStr) {
        this.selectedDate = new Date(dateStr);
    }
    
    getMonthItems() {
        const now = new Date();
        return this.items.filter(item => {
            const itemDate = new Date(item.date);
            return itemDate.getMonth() === now.getMonth() && itemDate.getFullYear() === now.getFullYear();
        });
    }
    
    exportData() {
        const data = JSON.stringify({ 
            items: this.items, 
            jobs: this.jobs, 
            hoursLog: this.hoursLog 
        }, null, 2);
        const blob = new Blob([data], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `budgetbloom-backup-${new Date().toISOString().split('T')[0]}.json`;
        a.click();
        URL.revokeObjectURL(url);
        this.showToast('Data exported! 📤');
    }
    
    importData() {
        document.getElementById('importFile').click();
    }
    
    handleImport(event) {
        const file = event.target.files[0];
        if (!file) return;
        
        const reader = new FileReader();
        reader.onload = (e) => {
            try {
                const data = JSON.parse(e.target.result);
                if (data.items) this.items = data.items;
                if (data.jobs) this.jobs = data.jobs;
                if (data.hoursLog) this.hoursLog = data.hoursLog;
                this.saveItems();
                this.saveJobs();
                this.saveHoursLog();
                this.renderPage();
                this.showToast('Data imported! 📥');
            } catch {
                this.showToast('Invalid file format ❌');
            }
        };
        reader.readAsText(file);
    }
    
    clearAllData() {
        if (confirm('Are you sure? This will delete all your data!')) {
            this.items = [];
            this.hoursLog = [];
            this.jobs = [];
            this.saveItems();
            this.saveHoursLog();
            this.saveJobs();
            this.renderPage();
            this.showToast('All data cleared 🗑️');
        }
    }
    
    showToast(message) {
        const toast = document.createElement('div');
        toast.style.cssText = `
            position: fixed;
            top: 80px;
            left: 50%;
            transform: translateX(-50%);
            background: var(--primary);
            color: white;
            padding: 12px 24px;
            border-radius: 24px;
            font-weight: 600;
            z-index: 300;
            animation: fadeIn 0.3s;
        `;
        toast.textContent = message;
        document.body.appendChild(toast);
        setTimeout(() => toast.remove(), 2000);
    }
}

// Initialize app
const app = new BudgetBloom();
