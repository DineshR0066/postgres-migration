import { UpdateOrderDto } from './dto/update.order.dto';
import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Order } from './entities/order.entity';
import { CreateOrderDto } from './dto/create.order.dto';
import { OrderItem } from 'src/order-items/entities/order-item.entity';

@Injectable()
export class OrdersService {
  constructor(
    @InjectRepository(Order)
    private orderRepository: Repository<Order>,
  ) {}

  async getOrderByPage(page: number, limit: number) {
    const skip = (page - 1) * limit;
    const [data, total] = await this.orderRepository.findAndCount({
      where: { is_deleted: false },
      skip,
      take: limit,
    });

    return {
      page,
      limit,
      totalOrders: total,
      totalPages: Math.ceil(total / limit),
      orders: data,
    };
  }

  async getOrderRevenueByStatus(order_status: string) {
    const result = await this.orderRepository
      .createQueryBuilder('o')
      .innerJoin(OrderItem, 'oi', 'oi.order_id = o.order_id')
      .where('o.order_status = :order_status', { order_status })
      .andWhere('o.is_deleted = :isDeleted', { isDeleted: false })
      .select('o.order_status', '_id')
      .addSelect('SUM(oi.price)', 'total_revenue')
      .groupBy('o.order_status')
      .getRawOne();

    return result ? [result] : [];
  }

  async getOrderById(id: string) {
    const order = await this.orderRepository.findOne({
      where: {
        order_id: id,
        is_deleted: false,
      },
    });
    if (!order) throw new NotFoundException('Order Not found');
    return order;
  }

  async createOrder(createOrderDto: CreateOrderDto) {
    return await this.orderRepository.save(createOrderDto);
  }

  async updateOrder(id: string, updateOrderDto: UpdateOrderDto) {
    await this.orderRepository.update({ order_id: id, is_deleted: false }, updateOrderDto);
    return await this.orderRepository.findOne({ where: { order_id: id } });
  }

  async deleteOrder(id: string) {
    await this.orderRepository.update({ order_id: id }, { is_deleted: true });
    return await this.orderRepository.findOne({ where: { order_id: id } });
  }

  async updateStatus(oid: string, status: string) {
    const res = await this.orderRepository.update({ order_id: oid }, { order_status: status });
    if (res.affected === 0) {
      return { message: 'cant update' };
    }
    return { message: 'updated sucessfully' };
  }
}

