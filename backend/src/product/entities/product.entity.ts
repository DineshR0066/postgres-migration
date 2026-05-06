import { Entity, Column, PrimaryColumn } from 'typeorm';

@Entity({ name: 'products' })
export class Product {
  @PrimaryColumn({ type: 'text' })
  product_id: string;

  @Column({ type: 'text' })
  product_category_name: string;

  @Column({ type: 'integer' })
  product_qty: number;

  @Column({ default: false })
  is_deleted: boolean;

  @Column({ type: 'text' })
  seller_id: string;

  @Column({ type: 'integer' })
  price: number;

  @Column({ type: 'text' })
  product_name: string;

  @Column({ type: 'text', nullable: true })
  product_image_url: string;
}
