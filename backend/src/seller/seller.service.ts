import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, ILike } from 'typeorm';
import { CreateProductDto, UpdateProductDto } from './dto/seller.dto';
import { Product } from 'src/product/entities/product.entity';
import { User } from 'src/user/entities/user.entity';
import * as crypto from 'crypto';
import { Order } from 'src/orders/entities/order.entity';
import { OrderItem } from 'src/order-items/entities/order-item.entity';
import { Payment } from 'src/payments/entities/payment.entity';

@Injectable()
export class SellerService {
  constructor(
    @InjectRepository(Order) private orderRepository: Repository<Order>,
    @InjectRepository(OrderItem) private orderItemRepository: Repository<OrderItem>,
    @InjectRepository(Product) private productRepository: Repository<Product>,
    @InjectRepository(User) private userRepository: Repository<User>,
  ) {}

  async getAllProduct(sid: string, limit?: number, page?: number) {
    const offset = (Number(page) - 1) * Number(limit);
    const data = await this.productRepository.find({
      where: {
        is_deleted: false,
        seller_id: sid,
      },
      skip: offset ? Number(offset) : 0,
      take: limit ? Number(limit) : 10,
    });
    return data;
  }

  async createProduct(product: CreateProductDto, sid: string) {
    const prod_id = crypto.randomBytes(16).toString('hex');
    await this.productRepository.save({
      ...product,
      is_deleted: false,
      seller_id: sid,
      product_id: prod_id,
    });
    return { message: 'Product added successfully' };
  }

  async getSearch(sid: string, name: string) {
    const data = await this.productRepository.find({
      where: {
        product_category_name: ILike(`%${name}%`),
        is_deleted: false,
        seller_id: sid,
      },
    });
    return data;
  }

  async deleteProduct(sid: string, pid?: string, pname?: string) {
    if (pid) {
      const data = await this.productRepository.update({ product_id: pid, seller_id: sid }, { is_deleted: true });
      if (data.affected === 0) return { message: 'No product found with that ID' };
      return { message: 'deleted successfully' };
    }
    const data = await this.productRepository.update({ product_category_name: pname }, { is_deleted: true });
    if (data.affected === 0) return { message: 'No product found with that ID' };
    return { message: 'deleted successfully' };
  }

  async updateProduct(sid: string, pid: string, upd: UpdateProductDto) {
    if (!pid) {
      return { message: 'nothing to update' };
    }
    await this.productRepository.update({ product_id: pid, seller_id: sid }, upd);
    return { message: 'success' };
  }

  async getDetails(email: string) {
    const data = await this.userRepository.findOne({
      where: {
        email,
        is_deleted: false,
      },
      select: ['username', 'email', 'role', 'city', 'state', 'zip_code'],
    });
    return data;
  }

  async productStatus(sid: string) {
    const data = await this.orderItemRepository
      .createQueryBuilder('oi')
      .innerJoin(Order, 'o', 'o.order_id = oi.order_id')
      .leftJoin(Payment, 'p', 'p.order_id = oi.order_id')
      .where('oi.is_deleted = :isDeleted', { isDeleted: false })
      .andWhere('oi.seller_id = :sid', { sid })
      .select([
        'o.order_status as order_status',
        'o.order_estimated_delivery_date as estimated_delivery_date',
        'p.payment_type as payment_type',
        'p.payment_installments as Installation',
        'oi.price as price',
        'oi.freight_value as freight_value',
        'oi.product_id as product_id',
        'oi.seller_id as seller_id',
        'oi.order_id as order_id',
      ])
      .getRawMany();
    return data;
  }

  async sellerDashboard(sid: string) {
    const totalProducts = await this.productRepository.count({
      where: {
        seller_id: sid,
        is_deleted: false,
      },
    });

    const orderStats = await this.orderItemRepository
      .createQueryBuilder('oi')
      .innerJoin(Order, 'o', 'o.order_id = oi.order_id')
      .where('oi.seller_id = :sid', { sid })
      .andWhere('oi.is_deleted = :isDeleted', { isDeleted: false })
      .select('o.order_status', 'status')
      .addSelect('COUNT(*)', 'count')
      .addSelect('SUM(oi.price + oi.freight_value)', 'revenue')
      .groupBy('o.order_status')
      .getRawMany();

    let statusCounts = {};
    let totalRevenue = 0;
    let totalLoss = 0;

    orderStats.forEach((stat) => {
      let status = stat.status?.trim().toLowerCase();
      statusCounts[status] = parseInt(stat.count, 10);

      if (status === 'delivered') {
        totalRevenue += parseFloat(stat.revenue);
      }
      if (status === 'cancelled') {
        totalLoss += parseFloat(stat.revenue);
      }
    });

    return {
      totalProducts,
      statusCounts,
      totalRevenue,
      totalLoss,
    };
  }
}

