import { Entity, Column, PrimaryGeneratedColumn } from 'typeorm';

@Entity({ name: 'payments' })
export class Payment {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'text' })
  order_id: string;

  @Column({ type: 'integer' })
  payment_sequential: number;

  @Column({ type: 'text' })
  payment_type: string;

  @Column({ type: 'integer' })
  payment_installments: number;

  @Column({ type: 'integer' })
  payment_value: number;

  @Column({ default: false })
  is_deleted: boolean;
}
