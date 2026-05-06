import { UpdateOrderItemDto } from './dto/update.order-item.dto';
import { CreateOrderItemDto } from './dto/create.order-item.dto';
import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { OrderItem } from './entities/order-item.entity';

@Injectable()
export class OrderItemsService {
  constructor(
    @InjectRepository(OrderItem)
    private orderItemRepository: Repository<OrderItem>,
  ) {}

  async getOrderItemByPage(page: number, limit: number) {
    const skip = (page - 1) * limit;
    const [data, total] = await this.orderItemRepository.findAndCount({
      where: { is_deleted: false },
      skip,
      take: limit,
    });

    return {
      page,
      limit,
      totalOrderItems: total,
      totalPages: Math.ceil(total / limit),
      orderItems: data,
    };
  }

  async getOrderItemById(id: number) {
    const orderItem = await this.orderItemRepository.findOne({
      where: {
        id,
        is_deleted: false,
      },
    });
    if (!orderItem) throw new NotFoundException('order item not found');
    return orderItem;
  }

  async getTotalPriceBySellerId(seller_id: string) {
    const orderItems = await this.orderItemRepository.find({
      where: { seller_id, is_deleted: false },
    });
    const totalPrice = orderItems.reduce((total, item) => total + Number(item.price), 0);
    return { seller_id, totalPrice };
  }

  async getTotalPriceByProductId(product_id: string) {
    const orderItems = await this.orderItemRepository.find({
      where: { product_id, is_deleted: false },
    });
    const totalPrice = orderItems.reduce((total, item) => total + Number(item.price), 0);
    return { product_id, totalPrice };
  }

  async getExpenseBySellerId(seller_id: string) {
    const orderItems = await this.orderItemRepository.find({
      where: { seller_id, is_deleted: false },
    });
    const totalExpense = orderItems.reduce((total, item) => total + Number(item.freight_value), 0);
    return { seller_id, totalExpense };
  }

  async createOrderItem(createOrderItemDto: CreateOrderItemDto) {
    const orderItem = await this.orderItemRepository.save(createOrderItemDto);
    return { message: 'Order item created successfully', data: orderItem };
  }

  async updateOrderItem(id: number, updateOrderItemDto: UpdateOrderItemDto) {
    await this.orderItemRepository.update({ id, is_deleted: false }, updateOrderItemDto);
    const updatedOrderItem = await this.orderItemRepository.findOne({ where: { id, is_deleted: false } });
    if (!updatedOrderItem) throw new NotFoundException('order item not found');
    return { message: 'Order item updated successfully', data: updatedOrderItem };
  }

  async deleteOrderItem(id: number) {
    await this.orderItemRepository.update({ id, is_deleted: false }, { is_deleted: true });
    const deletedOrderItem = await this.orderItemRepository.findOne({ where: { id } });
    if (!deletedOrderItem) throw new NotFoundException('order item not found');
    return { message: 'Order item deleted successfully', data: deletedOrderItem };
  }
}

