import { Entity, Column, PrimaryGeneratedColumn } from 'typeorm';

@Entity({ name: 'users' })
export class User {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  username: string;

  @Column()
  password: string;

  @Column()
  email: string;


  @Column({ default: 'customer' })
  role: string;

  @Column({ nullable: true })
  user_id: string;

  @Column({ type: 'varchar', nullable: true })
  refresh_token: string | null;

  @Column({ type: 'timestamp', nullable: true })
  refresh_expires: Date | null;

  @Column({ default: false })
  is_deleted: boolean;

  @Column()
  city: string;

  @Column()
  state: string;

  @Column()
  zip_code: number;

  @Column({ type: 'varchar', nullable: true, select: false })
  passResetToken: string | null;

  @Column({ type: 'timestamp', nullable: true })
  passResetExpires: Date | null;

  @Column({ type: 'jsonb', default: [] })
  addresses: any[];
}
