import { Entity, Column, PrimaryGeneratedColumn } from 'typeorm';

@Entity({ name: 'order-items' })
export class OrderItem {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'text' })
  order_id: string;

  @Column({ type: 'integer' })
  order_item_id: number;

  @Column({ type: 'text' })
  product_id: string;

  @Column({ type: 'text' })
  seller_id: string;

  @Column({ type: 'integer' })
  price: number;

  @Column({ type: 'integer' })
  freight_value: number;

  @Column({ default: false })
  is_deleted: boolean;
}
