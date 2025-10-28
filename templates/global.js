document.addEventListener('DOMContentLoaded', () => {
    // Check if invoiceData exists
    if (typeof invoiceData === 'undefined') {
        console.error('Invoice data is not available.');
        document.body.innerHTML = '<h1>Error: Invoice data not found.</h1>';
        return;
    }

    // --- Populate Header Info ---
    document.getElementById('company-name').textContent = invoiceData.company || 'Your Company';
    document.getElementById('company-address').textContent = invoiceData.address || 'Your Address';
    document.getElementById('company-phone').textContent = invoiceData.phone || 'Your Phone';
    document.getElementById('invoice-serial').textContent = invoiceData.serialNumber || 'N/A';
    document.getElementById('invoice-date').textContent = invoiceData.date || 'N/A';

    // --- Populate Billing Info ---
    const recipientInfoDiv = document.getElementById('recipient-info');
    const billTo = invoiceData.billTo;
    if (billTo && (billTo.company || billTo.address || billTo.phone)) {
        let content = '<h4>Bill To:</h4>';
        if (billTo.company) content += `<p><strong>${billTo.company}</strong></p>`;
        if (billTo.address) content += `<p>${billTo.address}</p>`;
        if (billTo.phone) content += `<p>${billTo.phone}</p>`;
        recipientInfoDiv.innerHTML = content;
    } else {
        recipientInfoDiv.innerHTML = '<h4>Bill To:</h4><p>N/A</p>';
    }

    // --- Populate Invoice Items Table ---
    const table = document.getElementById('invoice-items');
    const thead = table.createTHead();
    const tbody = table.createTBody();
    const headerRow = thead.insertRow();

    let subtotal = 0;

    // Dynamically set table headers based on invoice type
    let headers = [];
    if (invoiceData.invoiceType === 'monthlyPayment') { // Monthly Payment
        headers = ['Item Name', 'Description', 'Months', 'Price/Month', 'Total'];
    } else { // One-Time or default
        headers = ['Item Name', 'Description', 'Quantity', 'Unit Price', 'Total'];
    }
    headers.forEach(headerText => {
        const th = document.createElement('th');
        th.textContent = headerText;
        headerRow.appendChild(th);
    });

    // Populate table rows and calculate subtotal
    invoiceData.invoiceList.forEach(item => {
        const row = tbody.insertRow();
        if (invoiceData.invoiceType === 'monthlyPayment') {
            const price = parseFloat(item.perMonthCost) || 0;
            const months = Array.isArray(item.monthRange) ? item.monthRange : [];
            const total = price * months.length;
            subtotal += total;

            row.insertCell().textContent = item.name || '';
            row.insertCell().textContent = item.description || '';
            row.insertCell().textContent = months.join(', ');
            row.insertCell().textContent = price.toFixed(2);
            row.insertCell().textContent = total.toFixed(2);
        } else {
            const quantity = item.quantity || 0;
            const unitPrice = item.unitPrice || 0;
            const total = quantity * unitPrice;
            subtotal += total;

            row.insertCell().textContent = item.name || '';
            row.insertCell().textContent = item.description || '';
            row.insertCell().textContent = quantity;
            row.insertCell().textContent = unitPrice.toFixed(2);
            row.insertCell().textContent = total.toFixed(2);
        }
    });

    // --- Calculate and Populate Totals ---
    const totalDue = subtotal;

    document.getElementById('subtotal').textContent = `$${subtotal.toFixed(2)}`;
    document.getElementById('total-due').textContent = `$${totalDue.toFixed(2)}`;


    // --- Populate Payment Information ---
    const paymentDiv = document.getElementById('payment-info');
    let paymentHTML = '<h4>Payment Information</h4>';
    const paymentMethod = invoiceData.paymentMethod;
    if (paymentMethod) {
        switch (paymentMethod.type) {
            case 'pp':
                paymentHTML += `<p><strong>PayPal:</strong> ${paymentMethod.email || 'N/A'}</p>`;
                break;
            case 'pl':
                paymentHTML += `<p><strong>Payment Link:</strong> <a href="${invoiceData.paymentLink || '#'}">${invoiceData.paymentLink || 'N/A'}</a></p>`;
                break;
            case 'bd':
                paymentHTML += `
                    <p><strong>Bank Name:</strong> ${paymentMethod.bankName || 'N/A'}</p>
                    <p><strong>SWIFT Code:</strong> ${paymentMethod.swiftCode || 'N/A'}</p>
                    <p><strong>Account Number:</strong> ${paymentMethod.accountNumber || 'N/A'}</p>
                    <p><strong>Routing Number:</strong> ${paymentMethod.routingNumber || 'N/A'}</p>
                    <p><strong>Branch:</strong> ${paymentMethod.branch || 'N/A'}</p>
                `;
                if (paymentMethod.additionalInfo) {
                    paymentHTML += `<p><strong>Additional Details:</strong> ${paymentMethod.additionalInfo}</p>`;
                }
                break;
            case 'ot':
                paymentHTML += `<p>${paymentMethod.d || 'Check additional notes'}</p>`;
                break;
            case 'other':
                paymentHTML += `<p>${paymentMethod.d || 'Check additional notes'}</p>`;
                break;
        }
    }
    paymentDiv.innerHTML = paymentHTML;

    // --- Populate Additional Notes ---
    const notesDiv = document.getElementById('additional-notes');
    if (invoiceData.additionalNotes) {
        notesDiv.innerHTML = `<h4>General Invoice Notes</h4><p>${invoiceData.additionalNotes}</p>`;
    }
});