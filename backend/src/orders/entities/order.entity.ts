import { Entity, Column, PrimaryColumn } from 'typeorm';

@Entity({ name: 'orders' })
export class Order {
  @PrimaryColumn({ type: 'text' })
  order_id: string;

  @Column({ type: 'text' })
  customer_id: string;

  @Column({ type: 'text' })
  order_status: string;

  @Column({ default: false })
  is_deleted: boolean;
}
