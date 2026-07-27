import { z } from 'zod';
import { AVAILABILITY } from '../../models/product.model';
import { ORDER_STATUS } from '../../models/order.model';

export const createProductSchema = z.object({
  retailerId: z.string().min(1).max(64),
  name: z.string().min(1).max(160),
  description: z.string().max(2000).optional(),
  price: z.number().min(0),
  currency: z.string().min(3).max(3).default('AED'),
  imageUrl: z.string().url().optional(),
  category: z.string().max(80).optional(),
  availability: z.enum(AVAILABILITY).default('in_stock'),
});

export const updateProductSchema = createProductSchema.partial().omit({ retailerId: true });

export const createOrderSchema = z.object({
  contactId: z.string().min(1),
  items: z
    .array(
      z.object({
        retailerId: z.string(),
        name: z.string(),
        quantity: z.number().int().min(1).default(1),
        price: z.number().min(0),
      }),
    )
    .min(1),
  currency: z.string().min(3).max(3).default('AED'),
});

export const updateOrderStatusSchema = z.object({ status: z.enum(ORDER_STATUS) });

export type CreateProductInput = z.infer<typeof createProductSchema>;
export type UpdateProductInput = z.infer<typeof updateProductSchema>;
export type CreateOrderInput = z.infer<typeof createOrderSchema>;
