import { Entity, Column, PrimaryGeneratedColumn } from 'typeorm';

@Entity({ name: 'carts' })
export class Cart {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  product_id: string;

  @Column()
  user_id: string;

  @Column({ default: false })
  is_deleted: boolean;

  @Column({ default: 1 })
  quantity: number;
}
