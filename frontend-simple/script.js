// Enhanced Navigation functionality with external link support
document.addEventListener('DOMContentLoaded', function() {
    const navLinks = document.querySelectorAll('.nav-link');
    const pages = document.querySelectorAll('.page');

    navLinks.forEach(link => {
        link.addEventListener('click', function(e) {
            const href = this.getAttribute('href');
            
            // Handle external HTML file navigation
            if (href.includes('.html')) {
                // Update active state before navigation
                navLinks.forEach(l => l.classList.remove('active'));
                this.classList.add('active');
                
                // Store active nav state for when user returns
                localStorage.setItem('activeNavLink', href);
                
                // Don't prevent default for external links
                return;
            }
            
            // Handle internal hash navigation
            e.preventDefault();
            const targetPage = href.substring(1);

            // Update active nav link
            navLinks.forEach(l => l.classList.remove('active'));
            this.classList.add('active');

            // Show target page
            pages.forEach(page => page.classList.remove('active'));
            const targetElement = document.getElementById(targetPage);
            if (targetElement) {
                targetElement.classList.add('active');
            }
            
            // Update URL hash for browser history
            window.location.hash = targetPage;
            
            // Store current nav state
            localStorage.setItem('activeNavLink', href);
        });
    });

    // Handle browser back/forward buttons
    window.addEventListener('hashchange', function() {
        const hash = window.location.hash;
        if (hash) {
            const targetPage = hash.substring(1);
            const targetElement = document.getElementById(targetPage);
            const targetLink = document.querySelector(`a[href="${hash}"]`);
            
            if (targetElement && targetLink) {
                // Update nav link active state
                navLinks.forEach(l => l.classList.remove('active'));
                targetLink.classList.add('active');
                
                // Update page visibility
                pages.forEach(page => page.classList.remove('active'));
                targetElement.classList.add('active');
            }
        }
    });

    // Restore active nav state on page load
    const savedActiveLink = localStorage.getItem('activeNavLink');
    if (savedActiveLink && !savedActiveLink.includes('.html')) {
        const savedLink = document.querySelector(`a[href="${savedActiveLink}"]`);
        if (savedLink) {
            navLinks.forEach(l => l.classList.remove('active'));
            savedLink.classList.add('active');
            
            const targetPage = savedActiveLink.substring(1);
            const targetElement = document.getElementById(targetPage);
            if (targetElement) {
                pages.forEach(page => page.classList.remove('active'));
                targetElement.classList.add('active');
            }
        }
    }

    // Load dashboard stats on page load
    loadDashboardStats();
    
    // Initialize all functionality
    initializeAllFunctionality();
});

// Consolidated initialization function to avoid duplicate listeners
function initializeAllFunctionality() {
    initializeCampaignForm();
    initializeChannelManagement(); 
    initializeBasicCharts();
    initializeCampaignButtons();
    initializeUXEnhancements();
}

// Initialize campaign button functionality
function initializeCampaignButtons() {
    const loadCampaignsBtn = document.getElementById('loadCampaigns');
    const createTestCampaignBtn = document.getElementById('createTestCampaign');
    
    if (loadCampaignsBtn) {
        loadCampaignsBtn.addEventListener('click', loadCampaigns);
    }
    
    if (createTestCampaignBtn) {
        createTestCampaignBtn.addEventListener('click', createTestCampaign);
    }
}

// Dashboard functionality - Updated for Marketing KPIs
async function loadDashboardStats() {
    try {
        // Load analytics dashboard data instead of basic campaign stats
        const response = await fetch('/api/v1/analytics/dashboard');
        const data = await response.json();
        
        if (data.success && data.data) {
            const analyticsData = data.data;
            
            // Update primary KPIs with real data
            if (analyticsData.overview) {
                const overview = analyticsData.overview;
                
                // Overall ROI
                const roi = (overview.averageROI * 100).toFixed(1) + '%';
                document.getElementById('overallROI').textContent = roi;
                
                // Average CAC
                const cac = '$' + overview.averageCAC.toFixed(2);
                document.getElementById('averageCAC').textContent = cac;
                
                // Registration Rate
                const regRate = (overview.registrationRate * 100).toFixed(2) + '%';
                document.getElementById('registrationRate').textContent = regRate;
                
                // Payment Conversion Rate  
                const paymentRate = (overview.paymentConversionRate * 100).toFixed(2) + '%';
                document.getElementById('paymentConversionRate').textContent = paymentRate;
            }
        }
    } catch (error) {
        console.error('Error loading dashboard analytics:', error);
        // Fall back to static values if API fails
        document.getElementById('overallROI').textContent = '255.4%';
        document.getElementById('averageCAC').textContent = '$41.56';
        document.getElementById('registrationRate').textContent = '2.89%';
        document.getElementById('paymentConversionRate').textContent = '28.85%';
    }
}

// Campaigns functionality

async function loadCampaigns() {
    try {
        showMessage('Loading campaigns...', 'info');
        const response = await fetch('/api/v1/campaigns');
        const data = await response.json();
        
        if (data.success) {
            displayCampaigns(data.data);
            showMessage(`Loaded ${data.count} campaigns successfully`, 'success');
        } else {
            showMessage('Failed to load campaigns', 'error');
        }
    } catch (error) {
        console.error('Error loading campaigns:', error);
        showMessage('Error loading campaigns: ' + error.message, 'error');
    }
}

async function createTestCampaign() {
    try {
        const testCampaign = {
            channel_id: 1,
            campaign_name: `Test Campaign ${new Date().getTime()}`,
            budget: Math.floor(Math.random() * 5000) + 1000,
            actual_ad_spend: Math.floor(Math.random() * 500),
            primary_goal: 'registration',
            status: 'active',
            has_human_input: Math.random() > 0.5
        };
        
        showMessage('Creating test campaign...', 'info');
        const response = await fetch('/api/v1/campaigns', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(testCampaign)
        });
        
        const data = await response.json();
        
        if (data.success) {
            showMessage('Test campaign created successfully!', 'success');
            loadCampaigns(); // Reload campaigns
            loadDashboardStats(); // Update dashboard
        } else {
            showMessage('Failed to create campaign', 'error');
        }
    } catch (error) {
        console.error('Error creating campaign:', error);
        showMessage('Error creating campaign: ' + error.message, 'error');
    }
}

function displayCampaigns(campaigns) {
    const container = document.getElementById('campaignsTable');
    
    if (!campaigns || campaigns.length === 0) {
        container.innerHTML = '<p>No campaigns found. Click "Create Test Campaign" to add some data.</p>';
        return;
    }
    
    const table = `
        <table class="table">
            <thead>
                <tr>
                    <th>Campaign Name</th>
                    <th>Channel</th>
                    <th>Budget</th>
                    <th>Spent</th>
                    <th>Status</th>
                    <th>Goal</th>
                    <th>Created</th>
                    <th>Actions</th>
                </tr>
            </thead>
            <tbody>
                ${campaigns.map(campaign => `
                    <tr>
                        <td><strong>${campaign.campaign_name}</strong></td>
                        <td>${campaign.channel_name || 'Unknown'}</td>
                        <td>${formatCurrency(campaign.budget)}</td>
                        <td>${formatCurrency(campaign.actual_ad_spend)}</td>
                        <td><span class="status-badge status-${campaign.status}">${campaign.status.toUpperCase()}</span></td>
                        <td>${campaign.primary_goal || '-'}</td>
                        <td>${new Date(campaign.created_at).toLocaleDateString()}</td>
                        <td class="actions">
                            <button onclick="editCampaign(${campaign.id})" class="btn btn-small btn-outline">Edit</button>
                            <button onclick="deleteCampaign(${campaign.id})" class="btn btn-small" style="background: #dc3545; color: white;">Delete</button>
                        </td>
                    </tr>
                `).join('')}
            </tbody>
        </table>
    `;
    
    container.innerHTML = table;
}

// Utility functions
function formatCurrency(amount) {
    if (!amount || amount === null) return '$0.00';
    return new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency: 'USD',
    }).format(amount);
}

function getStatusColor(status) {
    switch (status) {
        case 'active': return '#28a745';
        case 'paused': return '#ffc107';
        case 'completed': return '#17a2b8';
        case 'cancelled': return '#dc3545';
        default: return '#6c757d';
    }
}

function showMessage(message, type) {
    const existingMessage = document.querySelector('.message');
    if (existingMessage) {
        existingMessage.remove();
    }
    
    const messageDiv = document.createElement('div');
    messageDiv.className = `message ${type}`;
    messageDiv.textContent = message;
    
    // Apply styles based on type
    const styles = {
        info: { background: '#d1ecf1', border: '#bee5eb', color: '#0c5460' },
        success: { background: '#d4edda', border: '#c3e6cb', color: '#155724' },
        error: { background: '#f8d7da', border: '#f5c6cb', color: '#721c24' }
    };
    
    const style = styles[type] || styles.info;
    messageDiv.style.cssText = `
        background: ${style.background};
        border: 1px solid ${style.border};
        color: ${style.color};
        padding: 1rem;
        border-radius: 4px;
        margin-bottom: 1rem;
    `;
    
    const container = document.getElementById('campaignsTable');
    container.parentNode.insertBefore(messageDiv, container);
    
    // Auto-remove after 5 seconds for non-error messages
    if (type !== 'error') {
        setTimeout(() => {
            if (messageDiv.parentNode) {
                messageDiv.remove();
            }
        }, 5000);
    }
}

// Campaign Form Management
let currentEditingId = null;

function initializeCampaignForm() {
    // Load marketing channels
    loadMarketingChannels();
    
    // Bind form events
    const form = document.getElementById('campaignForm');
    const toggleBtn = document.getElementById('toggleFormView');
    const cancelBtn = document.getElementById('cancelForm');
    const resetBtn = document.getElementById('resetForm');
    
    if (form) {
        form.addEventListener('submit', handleFormSubmit);
    }
    
    if (toggleBtn) {
        toggleBtn.addEventListener('click', toggleFormView);
    }
    
    if (cancelBtn) {
        cancelBtn.addEventListener('click', cancelForm);
    }
    
    if (resetBtn) {
        resetBtn.addEventListener('click', resetForm);
    }
}

async function loadMarketingChannels() {
    try {
        const response = await fetch('/api/v1/marketing-channels');
        const data = await response.json();
        
        if (data.success && data.data) {
            const channelSelect = document.getElementById('channelSelect');
            if (channelSelect) {
                // Clear existing options except the first one
                channelSelect.innerHTML = '<option value="">Select Channel</option>';
                
                // Add channel options
                data.data.forEach(channel => {
                    if (channel.is_active) {
                        const option = document.createElement('option');
                        option.value = channel.id;
                        option.textContent = channel.name;
                        channelSelect.appendChild(option);
                    }
                });
            }
        }
    } catch (error) {
        console.error('Error loading channels:', error);
        showMessage('Failed to load marketing channels', 'error');
    }
}

async function handleFormSubmit(e) {
    e.preventDefault();
    
    const formData = new FormData(e.target);
    const campaignData = {};
    
    // Build campaign data object
    for (let [key, value] of formData.entries()) {
        if (value.trim() !== '') {
            if (key === 'channel_id') {
                campaignData[key] = parseInt(value);
            } else if (key === 'budget' || key === 'actual_ad_spend') {
                campaignData[key] = parseFloat(value) || 0;
            } else {
                campaignData[key] = value;
            }
        }
    }
    
    try {
        const url = currentEditingId ? 
            `/api/v1/campaigns/${currentEditingId}` : 
            '/api/v1/campaigns';
        const method = currentEditingId ? 'PUT' : 'POST';
        
        const response = await fetch(url, {
            method: method,
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(campaignData)
        });
        
        const result = await response.json();
        
        if (result.success) {
            const message = currentEditingId ? 
                'Campaign updated successfully!' : 
                'Campaign created successfully!';
            showMessage(message, 'success');
            
            // Reset form and reload campaigns
            resetForm();
            hideForm();
            loadCampaigns();
            loadDashboardStats();
        } else {
            showMessage('Failed to save campaign: ' + (result.error || 'Unknown error'), 'error');
        }
    } catch (error) {
        console.error('Error saving campaign:', error);
        showMessage('Error saving campaign: ' + error.message, 'error');
    }
}

function toggleFormView() {
    const formSection = document.querySelector('.campaign-form-section');
    const toggleBtn = document.getElementById('toggleFormView');
    
    if (formSection.classList.contains('show')) {
        hideForm();
        toggleBtn.textContent = 'Show Form';
    } else {
        showForm();
        toggleBtn.textContent = 'Hide Form';
    }
}

function showForm() {
    const formSection = document.querySelector('.campaign-form-section');
    const toggleBtn = document.getElementById('toggleFormView');
    
    formSection.classList.add('show');
    toggleBtn.textContent = 'Hide Form';
}

function hideForm() {
    const formSection = document.querySelector('.campaign-form-section');
    const toggleBtn = document.getElementById('toggleFormView');
    
    formSection.classList.remove('show');
    toggleBtn.textContent = 'Show Form';
}

function editCampaign(campaignId) {
    // Find campaign data
    fetch(`/api/v1/campaigns/${campaignId}`)
        .then(response => response.json())
        .then(data => {
            if (data.success) {
                const campaign = data.data;
                currentEditingId = campaignId;
                
                // Fill form with campaign data
                document.getElementById('campaignName').value = campaign.campaign_name || '';
                document.getElementById('channelSelect').value = campaign.channel_id || '';
                document.getElementById('budget').value = campaign.budget || '';
                document.getElementById('primaryGoal').value = campaign.primary_goal || '';
                document.getElementById('startDate').value = campaign.start_date || '';
                document.getElementById('endDate').value = campaign.end_date || '';
                document.getElementById('status').value = campaign.status || '';
                document.getElementById('actualSpend').value = campaign.actual_ad_spend || '';
                
                // Update form UI
                document.getElementById('formTitle').textContent = 'Edit Campaign';
                document.getElementById('submitBtnText').textContent = 'Update Campaign';
                
                // Show form
                showForm();
                
                // Scroll to form
                document.querySelector('.campaign-form-section').scrollIntoView({ 
                    behavior: 'smooth' 
                });
            } else {
                showMessage('Failed to load campaign data', 'error');
            }
        })
        .catch(error => {
            console.error('Error loading campaign:', error);
            showMessage('Error loading campaign: ' + error.message, 'error');
        });
}

function cancelForm() {
    resetForm();
    hideForm();
}

function resetForm() {
    const form = document.getElementById('campaignForm');
    if (form) {
        form.reset();
    }
    
    currentEditingId = null;
    document.getElementById('formTitle').textContent = 'Create New Campaign';
    document.getElementById('submitBtnText').textContent = 'Create Campaign';
}

async function deleteCampaign(campaignId) {
    if (!confirm('Are you sure you want to delete this campaign? This action cannot be undone.')) {
        return;
    }
    
    try {
        const response = await fetch(`/api/v1/campaigns/${campaignId}`, {
            method: 'DELETE'
        });
        
        const result = await response.json();
        
        if (result.success) {
            showMessage('Campaign deleted successfully!', 'success');
            loadCampaigns();
            loadDashboardStats();
        } else {
            showMessage('Failed to delete campaign: ' + (result.error || 'Unknown error'), 'error');
        }
    } catch (error) {
        console.error('Error deleting campaign:', error);
        showMessage('Error deleting campaign: ' + error.message, 'error');
    }
}

// Channel Management Functions
let currentEditingChannelId = null;

function initializeChannelManagement() {
    // Bind channel form events
    const channelForm = document.getElementById('channelForm');
    const loadChannelsBtn = document.getElementById('loadChannels');
    const toggleChannelFormBtn = document.getElementById('toggleChannelFormView');
    const cancelChannelBtn = document.getElementById('cancelChannelForm');
    const resetChannelBtn = document.getElementById('resetChannelForm');
    
    if (channelForm) {
        channelForm.addEventListener('submit', handleChannelFormSubmit);
    }
    
    if (loadChannelsBtn) {
        loadChannelsBtn.addEventListener('click', loadChannels);
    }
    
    if (toggleChannelFormBtn) {
        toggleChannelFormBtn.addEventListener('click', toggleChannelFormView);
    }
    
    if (cancelChannelBtn) {
        cancelChannelBtn.addEventListener('click', cancelChannelForm);
    }
    
    if (resetChannelBtn) {
        resetChannelBtn.addEventListener('click', resetChannelForm);
    }
}

async function loadChannels() {
    try {
        showMessage('Loading channels...', 'info');
        const response = await fetch('/api/v1/marketing-channels');
        const data = await response.json();
        
        if (data.success) {
            displayChannels(data.data);
            showMessage(`Loaded ${data.count} channels successfully!`, 'success');
        } else {
            showMessage('Failed to load channels', 'error');
        }
    } catch (error) {
        console.error('Error loading channels:', error);
        showMessage('Error loading channels: ' + error.message, 'error');
    }
}

function displayChannels(channels) {
    const container = document.getElementById('channelsTable');
    
    if (!channels || channels.length === 0) {
        container.innerHTML = '<p>No marketing channels found. Create a new channel to get started.</p>';
        return;
    }
    
    const table = `
        <table class="table">
            <thead>
                <tr>
                    <th>Channel Name</th>
                    <th>Description</th>
                    <th>Status</th>
                    <th>Campaigns Count</th>
                    <th>Created</th>
                    <th>Actions</th>
                </tr>
            </thead>
            <tbody>
                ${channels.map(channel => `
                    <tr>
                        <td><strong>${channel.name}</strong></td>
                        <td>${channel.description || '-'}</td>
                        <td><span class="status-badge ${channel.is_active ? 'status-active' : 'status-paused'}">${channel.is_active ? 'ACTIVE' : 'INACTIVE'}</span></td>
                        <td id="campaigns-count-${channel.id}">-</td>
                        <td>${new Date(channel.created_at).toLocaleDateString()}</td>
                        <td class="actions">
                            <button onclick="editChannel(${channel.id})" class="btn btn-small btn-outline">Edit</button>
                            <button onclick="deleteChannel(${channel.id})" class="btn btn-small" style="background: #dc3545; color: white;">Delete</button>
                        </td>
                    </tr>
                `).join('')}
            </tbody>
        </table>
    `;
    
    container.innerHTML = table;
    
    // Load campaign counts for each channel
    channels.forEach(channel => loadChannelCampaignCount(channel.id));
}

async function loadChannelCampaignCount(channelId) {
    try {
        const response = await fetch(`/api/v1/campaigns?channel_id=${channelId}`);
        const data = await response.json();
        
        if (data.success) {
            const countElement = document.getElementById(`campaigns-count-${channelId}`);
            if (countElement) {
                countElement.textContent = data.count || 0;
            }
        }
    } catch (error) {
        console.error('Error loading campaign count for channel:', channelId, error);
    }
}

async function handleChannelFormSubmit(e) {
    e.preventDefault();
    
    const formData = new FormData(e.target);
    const channelData = {};
    
    // Build channel data object
    for (let [key, value] of formData.entries()) {
        if (value.trim() !== '') {
            if (key === 'is_active') {
                channelData[key] = value === 'true';
            } else {
                channelData[key] = value;
            }
        }
    }
    
    try {
        const url = currentEditingChannelId ? 
            `/api/v1/marketing-channels/${currentEditingChannelId}` : 
            '/api/v1/marketing-channels';
        const method = currentEditingChannelId ? 'PUT' : 'POST';
        
        const response = await fetch(url, {
            method: method,
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(channelData)
        });
        
        const result = await response.json();
        
        if (result.success) {
            const message = currentEditingChannelId ? 
                'Channel updated successfully!' : 
                'Channel created successfully!';
            showMessage(message, 'success');
            
            // Reset form and reload channels
            resetChannelForm();
            hideChannelForm();
            loadChannels();
            loadMarketingChannels(); // Refresh campaign form dropdown
        } else {
            showMessage('Failed to save channel: ' + (result.error || 'Unknown error'), 'error');
        }
    } catch (error) {
        console.error('Error saving channel:', error);
        showMessage('Error saving channel: ' + error.message, 'error');
    }
}

function toggleChannelFormView() {
    const formSection = document.querySelector('.channel-form-section');
    const toggleBtn = document.getElementById('toggleChannelFormView');
    
    if (formSection.classList.contains('show')) {
        hideChannelForm();
        toggleBtn.textContent = 'Show Form';
    } else {
        showChannelForm();
        toggleBtn.textContent = 'Hide Form';
    }
}

function showChannelForm() {
    const formSection = document.querySelector('.channel-form-section');
    const toggleBtn = document.getElementById('toggleChannelFormView');
    
    formSection.classList.add('show');
    toggleBtn.textContent = 'Hide Form';
}

function hideChannelForm() {
    const formSection = document.querySelector('.channel-form-section');
    const toggleBtn = document.getElementById('toggleChannelFormView');
    
    formSection.classList.remove('show');
    toggleBtn.textContent = 'Show Form';
}

function editChannel(channelId) {
    // Find channel data
    fetch(`/api/v1/marketing-channels/${channelId}`)
        .then(response => response.json())
        .then(data => {
            if (data.success) {
                const channel = data.data;
                currentEditingChannelId = channelId;
                
                // Fill form with channel data
                document.getElementById('channelName').value = channel.name || '';
                document.getElementById('channelDescription').value = channel.description || '';
                document.getElementById('channelStatus').value = channel.is_active ? 'true' : 'false';
                
                // Update form UI
                document.getElementById('channelFormTitle').textContent = 'Edit Channel';
                document.getElementById('channelSubmitBtnText').textContent = 'Update Channel';
                
                // Show form
                showChannelForm();
                
                // Scroll to form
                document.querySelector('.channel-form-section').scrollIntoView({ 
                    behavior: 'smooth' 
                });
            } else {
                showChannelMessage('Failed to load channel data', 'error');
            }
        })
        .catch(error => {
            console.error('Error loading channel:', error);
            showChannelMessage('Error loading channel: ' + error.message, 'error');
        });
}

async function deleteChannel(channelId) {
    if (!confirm('Are you sure you want to delete this channel? This will also affect associated campaigns.')) {
        return;
    }
    
    try {
        const response = await fetch(`/api/v1/marketing-channels/${channelId}`, {
            method: 'DELETE'
        });
        
        const result = await response.json();
        
        if (result.success) {
            showChannelMessage('Channel deleted successfully!', 'success');
            loadChannels();
            loadMarketingChannels(); // Refresh campaign form dropdown
        } else {
            showChannelMessage('Failed to delete channel: ' + (result.error || 'Unknown error'), 'error');
        }
    } catch (error) {
        console.error('Error deleting channel:', error);
        showChannelMessage('Error deleting channel: ' + error.message, 'error');
    }
}

function cancelChannelForm() {
    resetChannelForm();
    hideChannelForm();
}

function resetChannelForm() {
    const form = document.getElementById('channelForm');
    if (form) {
        form.reset();
    }
    
    currentEditingChannelId = null;
    document.getElementById('channelFormTitle').textContent = 'Create New Channel';
    document.getElementById('channelSubmitBtnText').textContent = 'Create Channel';
}

function showChannelMessage(message, type) {
    // Create message element
    const messageDiv = document.createElement('div');
    messageDiv.textContent = message;
    
    // Style based on type
    const styles = {
        success: { background: '#d4edda', border: '#c3e6cb', color: '#155724' },
        error: { background: '#f8d7da', border: '#f5c6cb', color: '#721c24' },
        info: { background: '#d1ecf1', border: '#bee5eb', color: '#0c5460' }
    };
    
    const style = styles[type] || styles.info;
    
    messageDiv.style.cssText = `
        background: ${style.background};
        border: 1px solid ${style.border};
        color: ${style.color};
        padding: 1rem;
        border-radius: 4px;
        margin-bottom: 1rem;
    `;
    
    const container = document.getElementById('channelsTable');
    container.parentNode.insertBefore(messageDiv, container);
    
    // Auto-remove after 5 seconds for non-error messages
    if (type !== 'error') {
        setTimeout(() => {
            if (messageDiv.parentNode) {
                messageDiv.remove();
            }
        }, 5000);
    }
}

// Basic Charts Functions - Phase 2
function initializeBasicCharts() {
    const refreshBtn = document.getElementById('refreshCharts');
    const exportBtn = document.getElementById('exportChartData');
    
    if (refreshBtn) {
        refreshBtn.addEventListener('click', loadBasicCharts);
    }
    
    if (exportBtn) {
        exportBtn.addEventListener('click', exportChartData);
    }
    
    // Load charts on page load
    setTimeout(loadBasicCharts, 1000);
}

async function loadBasicCharts() {
    try {
        // Load data for all charts
        const [campaignsResponse, channelsResponse] = await Promise.all([
            fetch('/api/v1/campaigns'),
            fetch('/api/v1/marketing-channels')
        ]);
        
        const campaignsData = await campaignsResponse.json();
        const channelsData = await channelsResponse.json();
        
        if (campaignsData.success && channelsData.success) {
            generateCampaignStatusChart(campaignsData.data);
            generateChannelBudgetChart(campaignsData.data, channelsData.data);
            generateCampaignActivityChart(campaignsData.data);
        } else {
            showChartError('Failed to load chart data');
        }
    } catch (error) {
        console.error('Error loading chart data:', error);
        showChartError('Error loading chart data: ' + error.message);
    }
}

function generateCampaignStatusChart(campaigns) {
    if (!campaigns || campaigns.length === 0) {
        document.getElementById('campaignStatusChart').innerHTML = '<p style="text-align: center; color: #666;">No campaign data available</p>';
        return;
    }
    
    // Count campaigns by status
    const statusCounts = {};
    campaigns.forEach(campaign => {
        const status = campaign.status || 'unknown';
        statusCounts[status] = (statusCounts[status] || 0) + 1;
    });
    
    const statusColors = {
        active: '#28a745',
        draft: '#ffc107',
        paused: '#dc3545',
        completed: '#17a2b8'
    };
    
    const total = campaigns.length;
    let chartHtml = '<div class="pie-chart">';
    
    Object.entries(statusCounts).forEach(([status, count]) => {
        const percentage = Math.round((count / total) * 100);
        const color = statusColors[status] || '#6c757d';
        
        chartHtml += `
            <div class="pie-slice">
                <div class="pie-slice-visual" style="background: ${color}">
                    ${percentage}%
                </div>
                <div style="font-size: 0.9rem; color: #333; font-weight: 500;">
                    ${status.toUpperCase()}
                </div>
                <div style="font-size: 0.8rem; color: #666;">
                    ${count} campaigns
                </div>
            </div>
        `;
    });
    
    chartHtml += '</div>';
    document.getElementById('campaignStatusChart').innerHTML = chartHtml;
}

function generateChannelBudgetChart(campaigns, channels) {
    if (!campaigns || campaigns.length === 0 || !channels || channels.length === 0) {
        document.getElementById('channelBudgetChart').innerHTML = '<p style="text-align: center; color: #666;">No budget data available</p>';
        return;
    }
    
    // Calculate budget by channel
    const channelBudgets = {};
    const channelNames = {};
    
    // Initialize channel names
    channels.forEach(channel => {
        channelNames[channel.id] = channel.name;
        channelBudgets[channel.id] = 0;
    });
    
    // Sum budgets by channel
    campaigns.forEach(campaign => {
        if (campaign.channel_id && campaign.budget) {
            channelBudgets[campaign.channel_id] = 
                (channelBudgets[campaign.channel_id] || 0) + parseFloat(campaign.budget);
        }
    });
    
    // Find max budget for scaling
    const maxBudget = Math.max(...Object.values(channelBudgets));
    
    const colors = ['#667eea', '#764ba2', '#f093fb', '#f5576c', '#4facfe'];
    
    let chartHtml = '<div class="chart-content">';
    let colorIndex = 0;
    
    Object.entries(channelBudgets).forEach(([channelId, budget]) => {
        const channelName = channelNames[channelId] || 'Unknown';
        const percentage = maxBudget > 0 ? (budget / maxBudget) * 100 : 0;
        const color = colors[colorIndex % colors.length];
        colorIndex++;
        
        if (budget > 0) {
            chartHtml += `
                <div class="chart-bar">
                    <div class="chart-bar-label">${channelName}</div>
                    <div class="chart-bar-visual">
                        <div class="chart-bar-fill" style="width: ${percentage}%; background: ${color}"></div>
                    </div>
                    <div class="chart-bar-value">$${formatNumber(budget)}</div>
                </div>
            `;
        }
    });
    
    chartHtml += '</div>';
    document.getElementById('channelBudgetChart').innerHTML = chartHtml;
}

function generateCampaignActivityChart(campaigns) {
    if (!campaigns || campaigns.length === 0) {
        document.getElementById('campaignActivityChart').innerHTML = '<p style="text-align: center; color: #666;">No activity data available</p>';
        return;
    }
    
    // Sort campaigns by created date (most recent first)
    const sortedCampaigns = campaigns
        .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
        .slice(0, 8); // Show last 8 activities
    
    let chartHtml = '<div class="timeline-chart">';
    
    sortedCampaigns.forEach(campaign => {
        const date = new Date(campaign.created_at).toLocaleDateString('en-US', {
            month: 'short',
            day: 'numeric'
        });
        
        const statusColors = {
            active: '#28a745',
            draft: '#ffc107',
            paused: '#dc3545',
            completed: '#17a2b8'
        };
        
        const statusColor = statusColors[campaign.status] || '#6c757d';
        
        chartHtml += `
            <div class="timeline-item">
                <div class="timeline-date">${date}</div>
                <div class="timeline-content">
                    <div class="timeline-title">${campaign.campaign_name}</div>
                    <div class="timeline-meta">
                        <span style="color: ${statusColor}; font-weight: 600;">
                            ${campaign.status.toUpperCase()}
                        </span>
                        • ${campaign.channel_name || 'Unknown Channel'}
                        • Budget: ${formatCurrency(campaign.budget)}
                    </div>
                </div>
            </div>
        `;
    });
    
    chartHtml += '</div>';
    document.getElementById('campaignActivityChart').innerHTML = chartHtml;
}

function showChartError(message) {
    const chartIds = ['campaignStatusChart', 'channelBudgetChart', 'campaignActivityChart'];
    chartIds.forEach(id => {
        document.getElementById(id).innerHTML = `<p style="text-align: center; color: #dc3545;">${message}</p>`;
    });
}

function formatNumber(num) {
    if (!num) return '0';
    
    if (num >= 1000000) {
        return (num / 1000000).toFixed(1) + 'M';
    } else if (num >= 1000) {
        return (num / 1000).toFixed(1) + 'K';
    } else {
        return num.toFixed(0);
    }
}

async function exportChartData() {
    try {
        const [campaignsResponse, channelsResponse] = await Promise.all([
            fetch('/api/v1/campaigns'),
            fetch('/api/v1/marketing-channels')
        ]);
        
        const campaignsData = await campaignsResponse.json();
        const channelsData = await channelsResponse.json();
        
        if (campaignsData.success && channelsData.success) {
            const exportData = {
                generated_at: new Date().toISOString(),
                campaigns: campaignsData.data,
                channels: channelsData.data,
                summary: {
                    total_campaigns: campaignsData.count,
                    total_channels: channelsData.count
                }
            };
            
            // Create and download file
            const dataStr = JSON.stringify(exportData, null, 2);
            const dataBlob = new Blob([dataStr], { type: 'application/json' });
            
            const link = document.createElement('a');
            link.href = URL.createObjectURL(dataBlob);
            link.download = `chart-data-${new Date().toISOString().split('T')[0]}.json`;
            link.click();
            
            showMessage('Chart data exported successfully!', 'success');
        } else {
            showMessage('Failed to export chart data', 'error');
        }
    } catch (error) {
        console.error('Error exporting data:', error);
        showMessage('Error exporting data: ' + error.message, 'error');
    }
}

// UX Enhancement Functions
function initializeUXEnhancements() {
    initializeHamburgerMenu();
    initializeLoadingStates();
    initializeFormValidation();
    initializeTooltips();
}

// Mobile hamburger menu functionality
function initializeHamburgerMenu() {
    const hamburger = document.getElementById('navHamburger');
    const navMenu = document.getElementById('navMenu');
    
    if (hamburger && navMenu) {
        hamburger.addEventListener('click', function() {
            navMenu.classList.toggle('active');
        });
        
        // Close menu when clicking outside
        document.addEventListener('click', function(e) {
            if (!hamburger.contains(e.target) && !navMenu.contains(e.target)) {
                navMenu.classList.remove('active');
            }
        });
        
        // Close menu when selecting a navigation link
        const navLinks = navMenu.querySelectorAll('.nav-link');
        navLinks.forEach(link => {
            link.addEventListener('click', () => {
                navMenu.classList.remove('active');
            });
        });
    }
}

// Enhanced loading states
function initializeLoadingStates() {
    // Add loading overlay functionality
    window.showLoadingOverlay = function(message = 'Loading...') {
        let overlay = document.getElementById('loadingOverlay');
        if (!overlay) {
            overlay = document.createElement('div');
            overlay.id = 'loadingOverlay';
            overlay.className = 'loading-overlay';
            overlay.innerHTML = `
                <div style="text-align: center;">
                    <div class="loading-spinner"></div>
                    <p style="margin-top: 1rem; color: #333;">${message}</p>
                </div>
            `;
            document.body.appendChild(overlay);
        }
        overlay.style.display = 'flex';
    };
    
    window.hideLoadingOverlay = function() {
        const overlay = document.getElementById('loadingOverlay');
        if (overlay) {
            overlay.style.display = 'none';
        }
    };
}

// Form validation enhancements
function initializeFormValidation() {
    const forms = document.querySelectorAll('form');
    forms.forEach(form => {
        const inputs = form.querySelectorAll('input, select');
        inputs.forEach(input => {
            input.addEventListener('blur', validateField);
            input.addEventListener('input', clearValidation);
        });
    });
}

function validateField(e) {
    const field = e.target;
    const formGroup = field.closest('.form-group');
    
    if (!formGroup) return;
    
    let isValid = true;
    let errorMessage = '';
    
    // Check required fields
    if (field.hasAttribute('required') && !field.value.trim()) {
        isValid = false;
        errorMessage = 'This field is required';
    }
    
    // Check email format
    if (field.type === 'email' && field.value && !isValidEmail(field.value)) {
        isValid = false;
        errorMessage = 'Please enter a valid email address';
    }
    
    // Check number fields
    if (field.type === 'number' && field.value) {
        const min = field.getAttribute('min');
        const max = field.getAttribute('max');
        const value = parseFloat(field.value);
        
        if (min && value < parseFloat(min)) {
            isValid = false;
            errorMessage = `Value must be at least ${min}`;
        } else if (max && value > parseFloat(max)) {
            isValid = false;
            errorMessage = `Value must be at most ${max}`;
        }
    }
    
    // Update visual feedback
    formGroup.classList.remove('error', 'success');
    const existingError = formGroup.querySelector('.error-message');
    if (existingError) {
        existingError.remove();
    }
    
    if (!isValid) {
        formGroup.classList.add('error');
        const errorDiv = document.createElement('div');
        errorDiv.className = 'error-message';
        errorDiv.textContent = errorMessage;
        formGroup.appendChild(errorDiv);
    } else if (field.value) {
        formGroup.classList.add('success');
    }
}

function clearValidation(e) {
    const field = e.target;
    const formGroup = field.closest('.form-group');
    
    if (formGroup) {
        formGroup.classList.remove('error', 'success');
        const existingError = formGroup.querySelector('.error-message');
        if (existingError) {
            existingError.remove();
        }
    }
}

function isValidEmail(email) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

// Enhanced tooltip functionality
function initializeTooltips() {
    // Tooltips are handled via CSS, but we can add enhanced positioning
    const tooltipElements = document.querySelectorAll('[data-tooltip]');
    
    tooltipElements.forEach(element => {
        element.addEventListener('mouseenter', function() {
            // Add any dynamic tooltip positioning logic here if needed
            // For now, CSS handles the basic tooltip display
        });
    });
}