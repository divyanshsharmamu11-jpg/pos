const { PrismaClient } = require('@prisma/client');
const { calculateItemTax } = require('../utils/gstCalculator');
const prisma = new PrismaClient();

exports.createInvoice = async (req, res) => {
  try {
    const { customerPhone, customerName, items, billDiscount = 0, paymentMode, paymentDetails, creditNoteCode } = req.body;
    if (!items || items.length === 0) return res.status(400).json({ error: 'Cart is empty' });

    const result = await prisma.$transaction(async (tx) => {
      let customer = null;
      if (customerPhone) {
        customer = await tx.customer.upsert({
          where: { phone: customerPhone },
          update: { ...(customerName && { name: customerName }) },
          create: { phone: customerPhone, name: customerName || 'Walk-in Customer' }
        });
      }
      let subtotal = 0, cgstTotal = 0, sgstTotal = 0, itemsGrandTotal = 0;
      const preparedItems = [];
      for (const item of items) {
        const variant = await tx.productVariant.findUnique({ where: { id: item.variantId }, include: { product: true } });
        if (!variant || variant.stockQty < item.quantity) throw new Error(`Insufficient stock for ${variant?.product?.name || 'item'}`);
        const taxInfo = calculateItemTax(variant.sellingPrice, item.quantity, item.discount || 0, variant.gstRate);
        subtotal += taxInfo.taxableValue; cgstTotal += taxInfo.cgstAmount; sgstTotal += taxInfo.sgstAmount; itemsGrandTotal += taxInfo.totalAmount;
        preparedItems.push({
          variantId: variant.id, quantity: item.quantity, unitPrice: variant.sellingPrice, discount: item.discount || 0,
          gstRate: taxInfo.gstRate, cgstAmount: taxInfo.cgstAmount, sgstAmount: taxInfo.sgstAmount, totalAmount: taxInfo.totalAmount
        });
        await tx.productVariant.update({ where: { id: variant.id }, data: { stockQty: { decrement: item.quantity } } });
        await tx.stockLog.create({ data: { variantId: variant.id, type: 'SALE', quantity: -item.quantity, note: 'POS Sale' } });
      }
      let creditRedeemed = 0;
      if (creditNoteCode) {
        const cn = await tx.creditNote.findUnique({ where: { code: creditNoteCode } });
        if (!cn || cn.isRedeemed) throw new Error('Invalid or already redeemed Credit Note');
        creditRedeemed = cn.amount;
        await tx.creditNote.update({ where: { id: cn.id }, data: { isRedeemed: true, redeemedAt: new Date() } });
      }
      const finalGrandTotal = Math.max(0, Number((itemsGrandTotal - billDiscount - creditRedeemed).toFixed(2)));
      const count = await tx.invoice.count();
      const invoiceNumber = `INV-${new Date().getFullYear()}-${String(count + 1).padStart(5, '0')}`;
      return tx.invoice.create({
        data: {
          invoiceNumber, customerId: customer ? customer.id : null, subtotal: Number(subtotal.toFixed(2)),
          discountAmount: Number((billDiscount + creditRedeemed).toFixed(2)), cgstTotal: Number(cgstTotal.toFixed(2)),
          sgstTotal: Number(sgstTotal.toFixed(2)), grandTotal: finalGrandTotal, paymentMode,
          paymentDetails: paymentDetails ? JSON.stringify(paymentDetails) : null, items: { create: preparedItems }
        },
        include: { customer: true, items: { include: { variant: { include: { product: true } } } } }
      });
    });
    res.status(201).json(result);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
};

exports.getInvoiceByNumber = async (req, res) => {
  try {
    const invoice = await prisma.invoice.findUnique({
      where: { invoiceNumber: req.params.invoiceNumber },
      include: { customer: true, items: { include: { variant: { include: { product: true } } } } }
    });
    if (!invoice) return res.status(404).json({ error: 'Invoice not found' });
    res.json(invoice);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

exports.processReturn = async (req, res) => {
  try {
    const { invoiceId, returnItems } = req.body;
    const result = await prisma.$transaction(async (tx) => {
      const invoice = await tx.invoice.findUnique({ where: { id: invoiceId }, include: { items: true } });
      if (!invoice) throw new Error('Invoice not found');
      let totalCreditAmount = 0;
      for (const rItem of returnItems) {
        const invItem = invoice.items.find(i => i.id === rItem.invoiceItemId);
        if (!invItem || rItem.returnQty > (invItem.quantity - invItem.returnedQty)) throw new Error('Invalid return qty');
        totalCreditAmount += (invItem.totalAmount / invItem.quantity) * rItem.returnQty;
        await tx.invoiceItem.update({ where: { id: invItem.id }, data: { returnedQty: { increment: rItem.returnQty } } });
        await tx.productVariant.update({ where: { id: invItem.variantId }, data: { stockQty: { increment: rItem.returnQty } } });
        await tx.stockLog.create({ data: { variantId: invItem.variantId, type: 'RETURN_IN', quantity: rItem.returnQty, note: `Return ${invoice.invoiceNumber}` } });
      }
      const baseCn = invoice.invoiceNumber.replace(/^INV-/, "CN-");
      const existingCn = await tx.creditNote.count({ where: { originalInv: invoice.invoiceNumber } });
      const cnCode = existingCn === 0 ? baseCn : `${baseCn}-${existingCn + 1}`;
      const creditNote = await tx.creditNote.create({ data: { code: cnCode, customerId: invoice.customerId, originalInv: invoice.invoiceNumber, amount: Number(totalCreditAmount.toFixed(2)) } });
      await tx.invoice.update({ where: { id: invoice.id }, data: { status: 'PARTIAL_RETURN' } });
      return creditNote;
    });
    res.status(201).json(result);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
};



exports.listInvoices=async(req,res)=>{try{const q=String(req.query.search||"").trim();const where=q?{OR:[{invoiceNumber:{contains:q}},{customer:{phone:{contains:q}}},{customer:{name:{contains:q}}}]}:{};const list=await prisma.invoice.findMany({where,include:{customer:true,items:{include:{variant:{include:{product:true}}}}},orderBy:{createdAt:"desc"}});res.json(list)}catch(e){res.status(500).json({error:e.message})}};

exports.getActiveCreditNotes=async(req,res)=>{try{const notes=await prisma.creditNote.findMany({where:{isRedeemed:false},include:{customer:true},orderBy:{createdAt:"desc"}});res.json(notes)}catch(e){res.status(500).json({error:e.message})}};

exports.listCustomers=async(req,res)=>{try{const customers=await prisma.customer.findMany({include:{invoices:{select:{id:true,grandTotal:true,createdAt:true}}},orderBy:{createdAt:"desc"}});const formatted=customers.map(c=>({id:c.id,name:c.name||"Customer",phone:c.phone||"",billCount:c.invoices.length,totalSpent:c.invoices.reduce((s,i)=>s+Number(i.grandTotal||0),0),lastVisit:c.invoices[0]?.createdAt||c.createdAt}));res.json(formatted)}catch(e){console.error(e);res.status(500).json({error:e.message})}};
