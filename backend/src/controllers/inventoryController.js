const { PrismaClient } = require('@prisma/client');
const { generateBarcode } = require('../utils/gstCalculator');
const prisma = new PrismaClient();

exports.createProductWithVariants = async (req, res) => {
  try {
    const { name, brand, category, hsnCode, supplier, purchaseRef, variants } = req.body;
    const createdProduct = await prisma.$transaction(async (tx) => {
      const product = await tx.product.create({ data: { name, brand, category, hsnCode: hsnCode || '6205' } });
      for (const v of variants) {
        const gstRate = v.gstRate || (v.sellingPrice > 1000 ? 12.0 : 5.0);
        const sku = `${category.slice(0, 3).toUpperCase()}-${product.id}-${v.color.slice(0, 3).toUpperCase()}-${v.size.toUpperCase()}-${Math.floor(10 + Math.random() * 89)}`;
        const createdVariant = await tx.productVariant.create({
          data: {
            productId: product.id, sku, barcode: v.barcode || generateBarcode(), size: v.size, color: v.color,
            costPrice: parseFloat(v.costPrice), mrp: parseFloat(v.mrp), sellingPrice: parseFloat(v.sellingPrice),
            gstRate, stockQty: parseInt(v.stockQty) || 0, lowStockLimit: parseInt(v.lowStockLimit) || 3
          }
        });
        if (v.stockQty > 0) {
          await tx.stockLog.create({
            data: { variantId: createdVariant.id, type: 'STOCK_IN', quantity: parseInt(v.stockQty), supplier: supplier || 'Direct', purchaseRef: purchaseRef || '', note: 'Initial Stock-In' }
          });
        }
      }
      return tx.product.findUnique({ where: { id: product.id }, include: { variants: true } });
    });
    res.status(201).json(createdProduct);
  } catch (error) {
    res.status(500).json({ error: 'Failed to create product', details: error.message });
  }
};

exports.stockInExisting = async (req, res) => {
  try {
    const { barcode, variantId, quantity, supplier, purchaseRef } = req.body;
    const qty = parseInt(quantity);
    const variant = await prisma.productVariant.findFirst({ where: barcode ? { barcode } : { id: parseInt(variantId) } });
    if (!variant) return res.status(404).json({ error: 'Variant not found' });
    const updated = await prisma.$transaction(async (tx) => {
      const u = await tx.productVariant.update({ where: { id: variant.id }, data: { stockQty: { increment: qty } }, include: { product: true } });
      await tx.stockLog.create({ data: { variantId: variant.id, type: 'STOCK_IN', quantity: qty, supplier, purchaseRef, note: 'Restock' } });
      return u;
    });
    res.json(updated);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

exports.scanBarcode = async (req, res) => {
  try {
    const variant = await prisma.productVariant.findUnique({ where: { barcode: req.params.code }, include: { product: true } });
    if (!variant) return res.status(404).json({ error: `No garment found for barcode: ${req.params.code}` });
    res.json(variant);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

exports.getAllInventory = async (req, res) => {
  try {
    const { search } = req.query;
    const variants = await prisma.productVariant.findMany({
      where: search ? { OR: [{ sku: { contains: search } }, { barcode: { contains: search } }, { color: { contains: search } }, { product: { name: { contains: search } } }] } : {},
      include: { product: true },
      orderBy: { updatedAt: 'desc' }
    });
    res.json(variants);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

exports.restockVariant=async(req,res)=>{try{const{barcode,variantId,addQty,supplier,purchaseRef}=req.body;const qty=Number(addQty);if(!qty||qty<=0)return res.status(400).json({error:"Enter valid quantity"});const variant=variantId?await prisma.productVariant.findUnique({where:{id:Number(variantId)}}):await prisma.productVariant.findUnique({where:{barcode:String(barcode).trim()}});if(!variant)return res.status(404).json({error:"Barcode not found"});const updated=await prisma.productVariant.update({where:{id:variant.id},data:{stockQty:{increment:qty}},include:{product:true}});await prisma.stockMovement.create({data:{variantId:variant.id,type:"PURCHASE",qtyChange:qty,reference:purchaseRef||supplier||"Quick Restock"}});res.json(updated)}catch(e){res.status(500).json({error:e.message})}};
