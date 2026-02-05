// --- VERİ YÖNETİMİ ---
let appState = {
    customers: JSON.parse(localStorage.getItem('customers')) || [
        { id: 1, name: "Ahmet Yılmaz", phone: "0532 123 45 67", avatar: "AY", birthDate: "1985-05-20" }
    ],
    policies: JSON.parse(localStorage.getItem('policies')) || [
        { id: 101, number: "POL-123456", customerId: 1, type: "Trafik Sigortası", start: "2025-01-15", end: "2026-06-15", premium: "4.500 TL", status: "active" }
    ],
    interactions: JSON.parse(localStorage.getItem('interactions')) || [],
    claims: JSON.parse(localStorage.getItem('claims')) || [],
    activePolicyFilter: 'all' // 'all' or 'urgent'
};

function save() {
    localStorage.setItem('customers', JSON.stringify(appState.customers));
    localStorage.setItem('policies', JSON.stringify(appState.policies));
    localStorage.setItem('interactions', JSON.stringify(appState.interactions));
    localStorage.setItem('claims', JSON.stringify(appState.claims));
    initApp(); // Her değişimden sonra arayüzü tazele
}

// --- BAŞLATMA ---
document.addEventListener('DOMContentLoaded', () => {
    checkAuth();
    setupEventListeners();
});

function checkAuth() {
    const isLoggedIn = sessionStorage.getItem('isLoggedIn');
    const loginContainer = document.getElementById('login-container');
    const appContainer = document.getElementById('app-container');

    if (isLoggedIn === 'true') {
        if (loginContainer) loginContainer.style.display = 'none';
        if (appContainer) appContainer.style.display = 'block';
        initApp();
    } else {
        if (loginContainer) loginContainer.style.display = 'flex';
        if (appContainer) appContainer.style.display = 'none';
        setupLoginForm();
    }
}

function setupLoginForm() {
    const loginForm = document.getElementById('login-form');
    if (!loginForm) return;

    loginForm.onsubmit = (e) => {
        e.preventDefault();
        const user = document.getElementById('username').value;
        const pass = document.getElementById('password').value;
        const error = document.getElementById('login-error');

        if (user === 'admin' && pass === 'admin') {
            sessionStorage.setItem('isLoggedIn', 'true');
            checkAuth();
        } else {
            if (error) {
                error.style.display = 'block';
                setTimeout(() => error.style.display = 'none', 3000);
            }
        }
    };
}

function initApp() {
    renderCustomers();
    renderAllPolicies();
    renderInteractions();
    renderClaims();
    refreshDashboard();
    populateCustomerDropdown();
    checkNotifications();
    checkCriticalAlerts(); // New in-app alert
}

function checkCriticalAlerts() {
    const criticalCount = appState.policies.filter(p => {
        const days = getDaysLeft(p.end);
        return days <= 10 && days >= 0;
    }).length;

    if (criticalCount > 0) {
        showToast(`Dikkat! ${criticalCount} adet kritik poliçe yenileme bekliyor.`, 'urgent');
    }
}

function showToast(message, type = 'info') {
    const container = document.getElementById('toast-container');
    if (!container) return;

    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.innerHTML = `
        <i class="fa-solid ${type === 'urgent' ? 'fa-triangle-exclamation' : 'fa-circle-info'}"></i>
        <span>${message}</span>
    `;

    container.appendChild(toast);

    // Trigger animation
    setTimeout(() => toast.classList.add('show'), 100);

    // Auto-remove
    setTimeout(() => {
        if (toast.parentNode) {
            toast.classList.remove('show');
            setTimeout(() => toast.remove(), 300);
        }
    }, 5000);
}

// --- TARİH HESAPLAMA YARDIMCISI ---
function getDaysLeft(dateStr) {
    const diff = new Date(dateStr) - new Date();
    return Math.ceil(diff / (1000 * 60 * 60 * 24));
}

// --- BROWSER NOTIFICATION ---
function checkNotifications() {
    if (!("Notification" in window)) {
        console.log("Tarayıcı bildirimleri desteklemiyor.");
        return;
    }

    const showNotification = () => {
        const urgentCount = appState.policies.filter(p => {
            const days = getDaysLeft(p.end);
            return days <= 30 && days >= 0;
        }).length;

        if (urgentCount > 0) {
            new Notification("Sigorta Asistanım", {
                body: `Dikkat! ${urgentCount} adet poliçenin süresi 30 günden az kaldı. Lütfen kontrol ediniz.`,
                icon: "https://cdn-icons-png.flaticon.com/512/2528/2528340.png"
            });
        }
    };

    if (Notification.permission === "granted") {
        showNotification();
    } else if (Notification.permission !== "denied") {
        Notification.requestPermission().then(permission => {
            if (permission === "granted") {
                showNotification();
            }
        });
    }
}

// --- YARDIMCI METİN FONKSİYONU ---
function toTitleCase(str) {
    if (!str) return "";
    return str.toLocaleLowerCase('tr').split(' ').map(function (word) {
        return (word.charAt(0).toLocaleUpperCase('tr') + word.slice(1));
    }).join(' ');
}

// --- ETKİLEŞİMLER ---
function setupEventListeners() {
    // Navigasyon
    document.querySelectorAll('.nav-item').forEach(item => {
        item.addEventListener('click', () => {
            const target = item.getAttribute('data-target');
            if (target === 'policies') {
                appState.activePolicyFilter = 'all'; // Reset filter when clicking sidebar
                renderAllPolicies();

                // Update header text back to default
                const header = document.querySelector('#policies .section-header h2');
                if (header) header.textContent = 'Tüm Poliçeler';
            }
            switchView(target);
        });
    });

    // Arama
    document.getElementById('global-search').addEventListener('input', (e) => {
        const val = e.target.value.toLowerCase();
        renderCustomers(val);
        renderAllPolicies(val);
        renderInteractions(val);
        renderClaims(val);
    });



    // Müşteri Kaydet
    document.getElementById('customer-form').onsubmit = (e) => {
        e.preventDefault();
        const id = document.getElementById('customer-form').dataset.editId;
        let name = document.getElementById('customer-name').value;
        const phone = document.getElementById('customer-phone').value;
        const birthDate = document.getElementById('customer-birthdate').value;

        // Auto-Format Name
        name = toTitleCase(name);

        if (id) { // Düzenleme
            const index = appState.customers.findIndex(c => c.id == id);
            appState.customers[index] = { ...appState.customers[index], name, phone, birthDate };
        } else { // Yeni Ekleme
            appState.customers.push({
                id: Date.now(),
                name,
                phone,
                birthDate
            });
        }
        delete document.getElementById('customer-form').dataset.editId;
        save(); closeModal(); e.target.reset();
    };

    // Poliçe Kaydet
    document.getElementById('policy-form').onsubmit = (e) => {
        e.preventDefault();
        const id = document.getElementById('policy-form').dataset.editId;
        const number = document.getElementById('policy-number').value;
        const customerId = document.getElementById('policy-customer').value;
        const type = document.getElementById('policy-type').value;
        const start = document.getElementById('policy-start').value;
        const end = document.getElementById('policy-end').value;
        const premium = document.getElementById('policy-premium').value;

        if (id) { // Düzenleme
            const index = appState.policies.findIndex(p => p.id == id);
            appState.policies[index] = {
                ...appState.policies[index],
                number,
                customerId: parseInt(customerId),
                type,
                start,
                end,
                premium
            };
        } else { // Yeni Ekleme
            appState.policies.push({
                id: Date.now(),
                number,
                customerId: parseInt(customerId),
                type,
                start,
                end,
                premium,
                status: 'active'
            });
        }
        delete document.getElementById('policy-form').dataset.editId;
        save(); closeModal(); e.target.reset();
    };

    // Etkileşim/Not Kaydet
    document.getElementById('interaction-form').onsubmit = (e) => {
        e.preventDefault();
        const customerId = document.getElementById('interaction-customer').value;
        const type = document.getElementById('interaction-type').value;
        const note = document.getElementById('interaction-note').value;
        const time = document.getElementById('interaction-time').value; // New

        appState.interactions.unshift({ // En üste ekle
            id: Date.now(),
            customerId: parseInt(customerId),
            date: new Date().toISOString().split('T')[0], // Bugünün tarihi
            time, // New
            type,
            note
        });
        save(); closeModal(); e.target.reset();
    };

    // ... (rest of the file until renderInteractions)

    function renderInteractions(filter = "") {
        const tbody = document.getElementById('interactions-table');
        tbody.innerHTML = '';
        appState.interactions.forEach(i => {
            const customer = appState.customers.find(c => c.id === i.customerId);
            if (customer && customer.name.toLowerCase().includes(filter)) {
                const iconMap = {
                    'Telefon': 'fa-phone',
                    'WhatsApp': 'fa-whatsapp',
                    'Yüzyüze': 'fa-handshake',
                    'Mail': 'fa-envelope',
                    'Diğer': 'fa-note-sticky'
                };
                const row = `<tr>
                    <td>${customer.name}</td>
                    <td>${i.date}</td>
                    <td>${i.time || '-'}</td> <!-- New -->
                    <td>Islem: ${i.type}</td>
                    <td>${i.note}</td>
                    <td><i class="fa-solid ${iconMap[i.type] || 'fa-circle'}"></i></td>
                </tr>`;
                tbody.innerHTML += row;
            }
        });
    }

    // YENİ: Hasar Dosyası Kaydet
    document.getElementById('claim-form').onsubmit = (e) => {
        e.preventDefault();
        const customerId = document.getElementById('claim-customer').value;
        const assetInfo = document.getElementById('claim-asset').value; // Simplified input
        const date = document.getElementById('claim-date').value;
        const desc = document.getElementById('claim-desc').value;

        // Auto-detect type roughly based on input (just for visual icon) or default to 'vehicle'
        // For simplicity, we save the asset info directly.
        let details = {
            plate: assetInfo, // Using 'plate' field generically for the asset info to keep render compatibility
            license: '',
            address: assetInfo
        };

        appState.claims.unshift({
            id: Date.now(),
            customerId: parseInt(customerId),
            type: 'vehicle', // Defaulting type or could infer. keeping it simple.
            details, // passing the constructed details
            date,
            desc,
            status: 'Açık'
        });
        save(); closeModal(); e.target.reset();
    };

    // Modal Aç/Kapat (Dinamik butonlar için sağlam yapı)
    document.body.addEventListener('click', (e) => {
        const btn = e.target.closest('.btn-primary');
        const statCard = e.target.closest('.stat-card');

        // 1. Buton Kontrolü
        if (btn) {
            const btnText = btn.textContent.toLowerCase();
            if (btnText.includes('müşteri')) openModal('new-customer-modal');
            else if (btnText.includes('poliçe')) openModal('new-policy-modal');
            else if (btnText.includes('not')) openModal('new-interaction-modal');
            else if (btnText.includes('dosya') || btnText.includes('hasar')) {
                openModal('new-claim-modal');
                toggleClaimFields(); // Varsayılan görünümü ayarla
            }
        }

        // 2. Kapatma Kontrolü
        if (e.target.closest('.close-modal') || e.target.classList.contains('modal-overlay')) closeModal();
    });
}

// Toggle Fields Helper (Global erişim için window'a ekliyoruz, HTML'den çağrılıyor)
window.toggleClaimFields = function () {
    const type = document.getElementById('claim-type').value;
    const vehicleFields = document.getElementById('claim-vehicle-fields');
    const propertyFields = document.getElementById('claim-property-fields');

    if (vehicleFields && propertyFields) {
        if (type === 'vehicle') {
            vehicleFields.style.display = 'block';
            propertyFields.style.display = 'none';
        } else {
            vehicleFields.style.display = 'none';
            propertyFields.style.display = 'block';
        }
    }
}

// Expose viewCustomerPolicies globally
window.viewCustomerPolicies = viewCustomerPolicies;

// --- TABLO ÇİZEN FONKSİYONLAR ---
function renderCustomers(filter = "") {
    const tbody = document.getElementById('customers-table');
    tbody.innerHTML = '';
    appState.customers.filter(c => c.name.toLowerCase().includes(filter)).forEach(c => {
        // Enforce formatting on display/access
        c.name = toTitleCase(c.name);

        const customerInteractions = appState.interactions.filter(i => i.customerId === c.id);
        const lastDate = customerInteractions.length > 0 ? customerInteractions[0].date : '-';

        const row = document.createElement('tr');
        row.innerHTML = `
            <td><i class="fa-solid fa-user" style="color:var(--text-gray); margin-right:8px;"></i> ${c.name}</td>
            <td>${c.birthDate || '-'}</td>
            <td>${c.phone}</td>
            <td>
                <button class="btn-badge-glass" onclick="viewCustomerPolicies(${c.id})">
                    ${appState.policies.filter(p => p.customerId === c.id).length} Adet <i class="fa-solid fa-eye"></i>
                </button>
            </td>
            <td>${lastDate}</td>
            <td class="actions">
                <button onclick="editCustomer(${c.id})" class="btn-edit"><i class="fa-solid fa-pen"></i></button>
                <button onclick="deleteCustomer(${c.id})" class="btn-delete"><i class="fa-solid fa-trash"></i></button>
            </td>`;
        tbody.appendChild(row);
    });
}

// --- MÜŞTERİ POLİÇELERİ GÖRÜNTÜLEME ---
function viewCustomerPolicies(customerId) {
    const policies = appState.policies.filter(p => p.customerId === customerId);
    const tbody = document.getElementById('customer-policies-list');
    tbody.innerHTML = '';

    if (policies.length === 0) {
        tbody.innerHTML = '<tr><td colspan="4" style="text-align:center;">Bu müşteriye ait poliçe bulunamadı.</td></tr>';
    } else {
        policies.forEach(p => {
            const days = getDaysLeft(p.end);
            const statusClass = days <= 10 ? 'danger' : (days <= 30 ? 'urgent' : 'active');
            const statusText = days <= 10 ? 'Kritik' : (days < 0 ? 'Bitti' : 'Aktif');

            tbody.innerHTML += `
                <tr>
                    <td>${p.type}</td>
                    <td>${p.end}</td>
                    <td>${p.premium}</td>
                    <td><span class="status ${statusClass}">${statusText}</span></td>
                </tr>
            `;
        });
    }
    openModal('customer-policies-modal');
}

function renderAllPolicies(filter = "") {
    const tbody = document.getElementById('all-policies-table');
    tbody.innerHTML = '';

    // Create a new array for display to avoid mutating the original state order if not desired.
    // Sorting Logic:
    // 1. Critical (Red): Days <= 10 (or expired)
    // 2. Urgent (Yellow): 10 < Days <= 30
    // 3. Active (Green): Days > 30 (or descending days)
    const displayPolicies = [...appState.policies].sort((a, b) => {
        const daysA = getDaysLeft(a.end);
        const daysB = getDaysLeft(b.end);
        return daysA - daysB; // Ascending sort: Smallest days (or negative) first
    });

    displayPolicies.forEach(p => {
        const customer = appState.customers.find(c => c.id === p.customerId);
        const customerName = customer ? customer.name : 'Bilinmeyen Müşteri'; // Fallback name

        // Filter logic
        const days = getDaysLeft(p.end);
        let showPolicy = true;

        if (appState.activePolicyFilter === 'urgent') {
            if (days <= 10 || days > 30) showPolicy = false;
        }

        // Apply search filter (check both policy number and (potentially missing) customer name)
        const matchesFilter = (p.number && p.number.toLowerCase().includes(filter)) ||
            customerName.toLowerCase().includes(filter);

        if (showPolicy && matchesFilter) {
            const statusClass = days < 0 ? 'danger' : (days <= 10 ? 'danger' : (days <= 30 ? 'urgent' : 'active'));
            const statusText = days < 0 ? 'Bitti' : (days <= 10 ? 'Kritik' : (days + ' Gün'));
            const row = `<tr>
                <td>${p.number || '#' + p.id}</td>
                <td>${customerName}</td>
                <td>${p.type}</td>
                <td>${p.end}</td>
                <td><span class="status ${statusClass}">${statusText}</span></td>
                <td class="actions">
                    <button onclick="editPolicy(${p.id})" class="btn-edit-sm"><i class="fa-solid fa-pen"></i></button>
                    <button onclick="deletePolicy(${p.id})" class="btn-delete-sm"><i class="fa-solid fa-xmark"></i></button>
                </td>
            </tr>`;
            tbody.innerHTML += row;
        }
    });
}

function renderInteractions(filter = "") {
    const tbody = document.getElementById('interactions-table');
    tbody.innerHTML = '';
    appState.interactions.forEach(i => {
        const customer = appState.customers.find(c => c.id === i.customerId);
        const customerName = customer ? customer.name : 'Bilinmeyen Müşteri'; // Fallback name

        if (customerName.toLowerCase().includes(filter)) {
            const iconMap = {
                'Telefon': 'fa-solid fa-phone',
                'WhatsApp': 'fa-brands fa-whatsapp',
                'Yüzyüze': 'fa-solid fa-handshake',
                'Mail': 'fa-solid fa-envelope',
                'Diğer': 'fa-solid fa-note-sticky'
            };
            const badgeMap = {
                'Telefon': 'phone',
                'WhatsApp': 'whatsapp',
                'Yüzyüze': 'face',
                'Mail': 'mail',
                'Diğer': 'other'
            };
            const badgeClass = badgeMap[i.type] || 'other';

            const row = `<tr>
                    <td>${customerName}</td>
                    <td>${i.date}</td>
                    <td>${i.time || '-'}</td> <!-- New -->
                    <td>Islem: ${i.type}</td>
                    <td>${i.note}</td>
                    <td>
                        <div class="icon-badge ${badgeClass}">
                            <i class="${iconMap[i.type] || 'fa-solid fa-circle'}"></i>
                        </div>
                    </td>
                </tr>`;
            tbody.innerHTML += row;
        }
    });
}

function renderClaims(filter = "") {
    const tbody = document.getElementById('claims-table');
    if (!tbody) return;
    tbody.innerHTML = '';
    appState.claims.forEach(c => {
        const customer = appState.customers.find(cu => cu.id === c.customerId);
        const customerName = customer ? customer.name : 'Bilinmeyen Müşteri';

        if (customerName.toLowerCase().includes(filter)) {
            let detailText = '';
            if (c.type === 'vehicle') {
                detailText = `<i class="fa-solid fa-car"></i> <strong>${c.details.plate}</strong><br><small>${c.details.license || ''}</small>`;
            } else {
                detailText = `<i class="fa-solid fa-house"></i> ${c.details.address}<br><small>${c.details.buildingInfo || ''}</small>`;
            }

            const row = document.createElement('tr');
            row.innerHTML = `
                <td>#${c.id}</td>
                <td>${customerName}</td>
                <td>${c.details.plate || c.details.address}</td>
                <td>${c.date}</td>
                <td><span class="status danger">${c.status}</span></td>
                <td><button class="btn-primary" style="padding:5px 10px; font-size:0.8rem">Detay</button></td>
            `;
            tbody.appendChild(row);
        }
    });
}

// --- SİLME VE DÜZENLEME ---
function deleteCustomer(id) {
    if (confirm('Bu müşteriyi ve tüm poliçelerini silmek istediğine emin misin?')) {
        appState.customers = appState.customers.filter(c => c.id !== id);
        appState.policies = appState.policies.filter(p => p.customerId !== id);
        appState.interactions = appState.interactions.filter(i => i.customerId !== id);
        appState.claims = appState.claims.filter(c => c.customerId !== id); // Hasar dosyalarını da sil
        save();
    }
}

function deletePolicy(id) {
    if (confirm('Bu poliçeyi silmek istiyor musun?')) {
        appState.policies = appState.policies.filter(p => p.id !== id);
        save();
    }
}

function editCustomer(id) {
    const c = appState.customers.find(c => c.id === id);
    document.getElementById('customer-name').value = c.name;
    document.getElementById('customer-phone').value = c.phone;
    document.getElementById('customer-birthdate').value = c.birthDate || '';
    document.getElementById('customer-form').dataset.editId = id;
    openModal('new-customer-modal');
}

function editPolicy(id) {
    const p = appState.policies.find(p => p.id === id);
    document.getElementById('policy-number').value = p.number || p.id;
    document.getElementById('policy-customer').value = p.customerId;
    document.getElementById('policy-type').value = p.type;
    document.getElementById('policy-start').value = p.start;
    document.getElementById('policy-end').value = p.end;
    document.getElementById('policy-premium').value = p.premium;
    document.getElementById('policy-form').dataset.editId = id;

    // Change modal title for editing context
    const modalHeader = document.querySelector('#new-policy-modal .modal-header h3');
    if (modalHeader) modalHeader.textContent = 'Poliçe Düzenle';

    openModal('new-policy-modal');
}

// --- YARDIMCI GÖRÜNÜM KOMUTLARI ---
function switchView(id) {
    document.querySelectorAll('.nav-item, .content-section').forEach(el => el.classList.remove('active'));

    // Reset filter when switching to policies view explicitly via sidebar (usually handled by listener)
    // But if we are switching TO policies view programmatically with a specific intent (like from the button), 
    // we might NOT want to reset. 
    // However, the sidebar click listener calls this. 
    // Let's handle the reset in the click listener instead to be safer, 
    // OR just check if the ID matches 'policies' and we didn't come from the special function.
    // Simpler: The special function 'showUrgentPolicies' will set the filter. 
    // The sidebar click listener (which calls switchView) should probably reset it.

    // Actually, looking at setupEventListeners, it calls switchView directly.
    // So we can check here: if we are switching to something OTHER than policies, reset filter?
    // Or if we are switching TO policies, do we reset?
    // Let's make a dedicated function for the button vs the sidebar.

    // For now, let's just do the DOM switching here.

    const targetLink = document.querySelector(`[data-target="${id}"]`);
    const targetSection = document.getElementById(id);

    if (targetLink) targetLink.classList.add('active');
    if (targetSection) targetSection.classList.add('active');
}

function openModal(id) {
    const modal = document.getElementById(id);
    const overlay = document.getElementById('modal-overlay');
    if (modal && overlay) {
        overlay.classList.add('active');
        modal.classList.add('active');
    }
}

function closeModal() {
    document.querySelectorAll('.modal, .modal-overlay').forEach(el => el.classList.remove('active'));
    document.getElementById('customer-form').reset();
    document.getElementById('policy-form').reset();
    document.getElementById('interaction-form').reset();

    const claimForm = document.getElementById('claim-form');
    if (claimForm) claimForm.reset();

    delete document.getElementById('customer-form').dataset.editId;
    delete document.getElementById('policy-form').dataset.editId;

    // Reset policy modal title
    const policyModalHeader = document.querySelector('#new-policy-modal .modal-header h3');
    if (policyModalHeader) policyModalHeader.textContent = 'Yeni Poliçe Ekle';
}

function populateCustomerDropdown() {
    const selectPolicy = document.getElementById('policy-customer');
    const selectInteraction = document.getElementById('interaction-customer');
    const selectClaim = document.getElementById('claim-customer');

    const options = appState.customers.map(c => `<option value="${c.id}">${c.name}</option>`).join('');

    if (selectPolicy) selectPolicy.innerHTML = options;
    if (selectInteraction) selectInteraction.innerHTML = options;
    if (selectClaim) selectClaim.innerHTML = '<option value="">Seçiniz</option>' + options;
}

function refreshDashboard() {
    // Urgent Policies Filter
    let urgentPolicies = appState.policies.filter(p => {
        const days = getDaysLeft(p.end);
        return days <= 30 && days >= 0;
    });

    // Sort Urgent Policies: Least Days First (Red -> Yellow)
    urgentPolicies.sort((a, b) => {
        return getDaysLeft(a.end) - getDaysLeft(b.end);
    });

    // Counts
    document.getElementById('urgent-count').textContent = urgentPolicies.length;
    document.getElementById('total-policies-count').textContent = appState.policies.length;
    document.getElementById('total-customers-count').textContent = appState.customers.length; // New Count

    // Today's Interactions
    const today = new Date().toISOString().split('T')[0];
    const todayCount = appState.interactions.filter(i => i.date === today).length;
    document.getElementById('today-interactions').textContent = todayCount;

    // Render Urgent Table
    const tbody = document.getElementById('urgent-policies-table');
    if (tbody) {
        tbody.innerHTML = '';
        urgentPolicies.forEach(p => {
            const customer = appState.customers.find(c => c.id === p.customerId);
            const days = getDaysLeft(p.end);
            const statusClass = days <= 10 ? 'danger' : 'urgent';
            const statusText = days <= 10 ? 'Kritik' : 'Yaklaşıyor';

            const row = document.createElement('tr');

            // Message Button Logic (<= 14 Days)
            let actionBtn = `<button class="btn-inspect" onclick="showUrgentPolicies()">İncele</button>`;
            if (days <= 14) {
                actionBtn = `<button class="btn-message" onclick="sendExpiryMessage(${p.id})"><i class="fa-brands fa-whatsapp"></i> Mesaj</button>`;
            }

            row.innerHTML = `
                <td>${customer ? customer.name : 'Bilinmeyen'}</td>
                <td>${p.type}</td>
                <td>${p.end}</td>
                <td><span class="status ${statusClass}">${statusText}</span></td>
                <td><strong>${days} Gün</strong></td>
                <td>${actionBtn}</td>
            `;
            tbody.appendChild(row);
        });
    }
}

// --- MESAJ GÖNDERME FONKSİYONU ---
function sendExpiryMessage(policyId) {
    const policy = appState.policies.find(p => p.id === policyId);
    if (!policy) return;
    const customer = appState.customers.find(c => c.id === policy.customerId);
    if (!customer) return;

    const message = `Sayın ${customer.name}, ${policy.end} tarihinde bitecek olan ${policy.type} poliçeniz için yenileme vaktiniz yaklaşıyor. Lütfen bizimle iletişime geçiniz.`;

    if (confirm(`Aşağıdaki mesaj gönderilsin mi?\n\n"${message}"`)) {
        // Simulate sending
        alert(`Mesaj başarıyla şuraya gönderildi: ${customer.phone}`);

        // Log Interaction
        appState.interactions.unshift({
            id: Date.now(),
            customerId: customer.id,
            date: new Date().toISOString().split('T')[0],
            time: new Date().toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' }),
            type: 'WhatsApp', // Or SMS
            note: `Otomatik Hatırlatma: ${policy.type} bitiş uyarısı gönderildi.`
        });
        save(); // Save interaction
    }
}

// Expose globally
window.sendExpiryMessage = sendExpiryMessage;

function showUrgentPolicies() {
    appState.activePolicyFilter = 'urgent';
    renderAllPolicies();
    switchView('policies');

    // Update header to reflect filter
    const header = document.querySelector('#policies .section-header h2');
    if (header) header.textContent = 'Yaklaşan Poliçeler (11-30 Gün)';
}
window.showUrgentPolicies = showUrgentPolicies;