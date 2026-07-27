import { Types } from 'mongoose';
import { HttpError } from '../../lib/errors';
import { Contact } from '../../models/contact.model';
import { Order, type OrderStatus } from '../../models/order.model';
import { Product } from '../../models/product.model';
import type { CreateOrderInput, CreateProductInput, UpdateProductInput } from './catalog.schemas';

function productView(p: InstanceType<typeof Product>) {
  return {
    id: p.id,
    retailerId: p.retailerId,
    name: p.name,
    description: p.description,
    price: p.price,
    currency: p.currency,
    imageUrl: p.imageUrl,
    category: p.category,
    availability: p.availability,
    createdAt: p.createdAt,
  };
}

// ---- Products ----
export async function listProducts(orgId: string) {
  const products = await Product.find({ orgId }).sort({ createdAt: -1 });
  return products.map(productView);
}

export async function createProduct(orgId: string, input: CreateProductInput) {
  const exists = await Product.findOne({ orgId, retailerId: input.retailerId });
  if (exists) throw new HttpError(409, `A product with SKU "${input.retailerId}" already exists`);
  const p = await Product.create({ orgId, ...input });
  return productView(p);
}

export async function updateProduct(orgId: string, id: string, input: UpdateProductInput) {
  const p = await Product.findOne({ _id: id, orgId }).catch(() => null);
  if (!p) throw new HttpError(404, 'Product not found');
  Object.assign(p, input);
  await p.save();
  return productView(p);
}

export async function deleteProduct(orgId: string, id: string) {
  const p = await Product.findOneAndDelete({ _id: id, orgId }).catch(() => null);
  if (!p) throw new HttpError(404, 'Product not found');
  return { success: true };
}

// ---- Orders ----
function orderView(o: InstanceType<typeof Order>, contactName?: string | null, waPhone?: string | null) {
  return {
    id: o.id,
    contactId: o.contactId.toString(),
    contact: contactName !== undefined ? { name: contactName, waPhone } : undefined,
    items: o.items,
    total: o.total,
    currency: o.currency,
    status: o.status,
    source: o.source,
    createdAt: o.createdAt,
  };
}

export async function listOrders(orgId: string) {
  const orders = await Order.find({ orgId })
    .sort({ createdAt: -1 })
    .limit(100)
    .populate<{ contactId: { name: string | null; waPhone: string } }>('contactId', 'name waPhone');
  return orders.map((o) => {
    const c = o.contactId as unknown as { name: string | null; waPhone: string } | null;
    return {
      id: o.id,
      items: o.items,
      total: o.total,
      currency: o.currency,
      status: o.status,
      source: o.source,
      contact: c ? { name: c.name, waPhone: c.waPhone } : null,
      createdAt: o.createdAt,
    };
  });
}

export async function createOrder(orgId: string, input: CreateOrderInput) {
  const contact = await Contact.findOne({ _id: input.contactId, orgId }).catch(() => null);
  if (!contact) throw new HttpError(404, 'Contact not found');
  const total = input.items.reduce((s, i) => s + i.price * i.quantity, 0);
  const order = await Order.create({
    orgId,
    contactId: contact._id,
    items: input.items,
    total,
    currency: input.currency,
    source: 'manual',
  });
  return orderView(order, contact.name, contact.waPhone);
}

export async function setOrderStatus(orgId: string, id: string, status: OrderStatus) {
  const order = await Order.findOne({ _id: id, orgId }).catch(() => null);
  if (!order) throw new HttpError(404, 'Order not found');
  order.status = status;
  await order.save();
  return orderView(order);
}

export async function catalogStats(orgId: string) {
  const org = new Types.ObjectId(orgId);
  const [products, orders, revenueAgg] = await Promise.all([
    Product.countDocuments({ orgId: org }),
    Order.countDocuments({ orgId: org }),
    Order.aggregate<{ _id: null; revenue: number }>([
      { $match: { orgId: org, status: { $in: ['confirmed', 'shipped', 'completed'] } } },
      { $group: { _id: null, revenue: { $sum: '$total' } } },
    ]),
  ]);
  return { products, orders, revenue: revenueAgg[0]?.revenue ?? 0 };
}
