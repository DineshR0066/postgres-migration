import { BuyProductDto, BuyAllDto } from './dto/buyProduct.Dto';
import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DataSource, ILike, MoreThan, Between, LessThanOrEqual, MoreThanOrEqual, Not } from 'typeorm';
import { Order } from 'src/orders/entities/order.entity';
import { User } from './entities/user.entity';
import { Product } from 'src/product/entities/product.entity';
import * as crypto from 'crypto';
import { OrderItem } from 'src/order-items/entities/order-item.entity';
import { Cart } from './entities/cart.entity';
import { Payment } from 'src/payments/entities/payment.entity';
import { NotFoundException, BadRequestException } from '@nestjs/common';
import dayjs from 'dayjs';
import { ConflictException, InternalServerErrorException } from '@nestjs/common';
import { MailService } from 'src/mail/mail.service';
import * as bcrypt from 'bcrypt';

@Injectable()
export class UserService {
  constructor(
    @InjectRepository(Order) private orderRepository: Repository<Order>,
    @InjectRepository(User) private userRepository: Repository<User>,
    @InjectRepository(Product) private productRepository: Repository<Product>,
    @InjectRepository(OrderItem) private orderItemRepository: Repository<OrderItem>,
    @InjectRepository(Payment) private paymentRepository: Repository<Payment>,
    @InjectRepository(Cart) private cartRepository: Repository<Cart>,
    private mailService: MailService,
    private dataSource: DataSource,
  ) {}


  async getAllProduct(uid: string, limit?: number, offset?: number) {
    const data = await this.orderItemRepository
      .createQueryBuilder('oi')
      .innerJoin(Order, 'o', 'o.order_id = oi.order_id')
      .innerJoin(Payment, 'p', 'p.order_id = oi.order_id')
      .innerJoin(Product, 'prod', 'prod.product_id = oi.product_id')
      .where('oi.is_deleted = :isDeleted', { isDeleted: false })
      .andWhere('o.customer_id = :uid', { uid })
      .select([
        'oi.order_id as order_id',
        'oi.price as product_price',
        'oi.freight_value as freight_value',
        'p.payment_value as total_price',
        'o.order_status as status',
        'p.payment_type as payment_type',
        'p.payment_installments as Installation',
        'prod.product_name as product_name',
        'prod.product_image_url as product_img',

      ])
      .offset(offset ? Number(offset) : 0)
      .limit(limit ? Number(limit) : 10)
      .getRawMany();
    return data;
  }


  async getDetails(user_id: string) {
    const data = await this.userRepository.findOne({
      where: {
        user_id,
        is_deleted: false,
      },
    });
    return data;
  }


  async getProducts(limit?: number, offset?: number) {
    const data = await this.productRepository.find({
      where: {
        is_deleted: false,
        product_qty: MoreThan(0),
      },
      skip: offset ? Number(offset) : 0,
      take: limit ? Number(limit) : undefined,
    });
    return data;
  }


  async buyProduct(buyProductDto: BuyProductDto) {
    const { product_id, quantity, customer_id, payment_type, payment_installments, address } = buyProductDto;
    const finalAddress = address;
    const product = await this.productRepository.findOne({ where: { product_id } });

    if (!product) {
      throw new NotFoundException('Product not found');
    }

    if (product.product_qty < quantity) {
      throw new BadRequestException('Insufficient stock');
    }

    const order_id = crypto.randomBytes(16).toString('hex');

    const order = await this.orderRepository.save({
      order_id,
      customer_id,
      order_status: 'created',
      order_purchase_timestamp: dayjs().format('YYYY-MM-DD HH:mm:ss'),
      order_estimated_delivery_date: dayjs().add(7, 'day').format('YYYY-MM-DD HH:mm:ss'),
      is_deleted: false,
    });

    const orderItem = await this.orderItemRepository.save({
      order_id: order.order_id,
      order_item_id: 1,
      product_id,
      seller_id: product.seller_id,
      price: product.price,
      freight_value: Math.max(10, Math.min(25, product.price * 0.03)),
      is_deleted: false,
    });


    const paymentValue = product.price * quantity;

    const payment = await this.paymentRepository.save({
      order_id: order.order_id,
      payment_sequential: 1,
      payment_type,
      payment_installments,
      payment_value: paymentValue,
      is_deleted: false,
    });

    await this.productRepository.decrement({ product_id }, 'product_qty', quantity);

    const customer = await this.userRepository.findOne({ where: { user_id: customer_id } });
    if (customer?.email) {
      this.mailService
        .sendOrderConfirmation(customer.email, {
          orderId: order.order_id,
          totalAmount: paymentValue,
          items: [
            {
              name: product.product_name,
              quantity: quantity,
              price: product.price,
            },
          ],
        })
        .catch((err) => console.error('Mail failed', err));
      return {
        message: 'Order placed successfully',
        order,
        orderItem,
        payment,
      };
    }
  }


  async addToCart(uid: string, pid: string) {
    const res = await this.cartRepository.save({ product_id: pid, user_id: uid });
    return res;
  }


  async cart(uid: string) {
    const data = await this.cartRepository
      .createQueryBuilder('c')
      .innerJoin(Product, 'prod', 'prod.product_id = c.product_id')
      .where('c.is_deleted = :isDeleted', { isDeleted: false })
      .andWhere('c.user_id = :uid', { uid })
      .select([
        'prod.product_id as product_id',
        'prod.product_category_name as product_category_name',
        'prod.product_image_url as product_image_url',
        'prod.price as price',
        'prod.product_qty as product_qty',
        'c.quantity as quantity',
      ])
      .getRawMany();
    return data;
  }


  async remove(uid: string, pid: string) {
    await this.cartRepository.update(
      { is_deleted: false, product_id: pid, user_id: uid },
      { is_deleted: true },
    );
    return { success: true };
  }


  async userDashboard(uid: string) {
    const result = await this.orderRepository
      .createQueryBuilder('o')
      .leftJoin(OrderItem, 'oi', 'oi.order_id = o.order_id')
      .where('o.customer_id = :uid', { uid })
      .andWhere('o.is_deleted = :isDeleted', { isDeleted: false })
      .select([
        'COUNT(DISTINCT o.order_id) as total_orders',
        'SUM(CASE WHEN o.order_status = \'delivered\' THEN 1 ELSE 0 END) as delivered_orders',
        'SUM(COALESCE(oi.price, 0) + COALESCE(oi.freight_value, 0)) as total_spent',
      ])
      .getRawOne();

    return {
      total_orders: parseInt(result?.total_orders || '0', 10),
      delivered_orders: parseInt(result?.delivered_orders || '0', 10),
      total_spent: parseFloat(result?.total_spent || '0').toFixed(2),
    };
  }


  async searchProduct(prod: string, limit: number, offset: number, min?: number, max?: number) {
    const where: any = {
      is_deleted: false,
    };

    if (prod) {
      where.product_name = ILike(`%${prod}%`);
      // For $or behavior in TypeORM where clause:
      // where: [ { product_name: ILike(...) }, { product_category_name: ILike(...) } ]
    }

    const minNum = min !== undefined ? Number(min) : undefined;
    const maxNum = max !== undefined ? Number(max) : undefined;

    if (minNum !== undefined && maxNum !== undefined) {
      where.price = Between(minNum, maxNum);
    } else if (minNum !== undefined) {
      where.price = MoreThanOrEqual(minNum);
    } else if (maxNum !== undefined) {
      where.price = LessThanOrEqual(maxNum);
    }

    const data = await this.productRepository.find({
      where: prod ? [
        { ...where, product_name: ILike(`%${prod}%`) },
        { ...where, product_category_name: ILike(`%${prod}%`) }
      ] : where,
      skip: Number(offset),
      take: Number(limit),
    });
    return data;
  }


  async updateUser(uid: string, body: any) {
    try {
      if (body.data.email) {
        const userExists = await this.userRepository.findOne({
          where: { email: body.data.email, user_id: Not(uid) },
        });
        if (userExists) {
          throw new ConflictException('Email already exists');
        }
      }

      const updateData: any = { ...body.data };

      if (body.data.currentPassword && body.data.newPassword) {
        const user = await this.userRepository.findOne({ where: { user_id: uid } });
        if (!user) {
          throw new NotFoundException('User not found');
        }

        const isMatch = await bcrypt.compare(body.data.currentPassword, user.password);
        if (!isMatch) {
          throw new BadRequestException('Current password is incorrect');
        }
        const hashedNewPassword = await bcrypt.hash(body.data.newPassword, 10);
        updateData.password = hashedNewPassword;

        delete updateData.currentPassword;
        delete updateData.newPassword;
      }

      await this.userRepository.update({ user_id: uid }, updateData);
      const updatedUser = await this.userRepository.findOne({ where: { user_id: uid } });

      if (!updatedUser) {
        throw new NotFoundException('User not found');
      }
      return updatedUser;
    } catch (error) {
      if (error instanceof ConflictException || error instanceof BadRequestException || error instanceof NotFoundException) {
        throw error;
      }
      console.error('Profile update error:', error);
      throw new InternalServerErrorException('Failed to update profile');
    }
  }


  async addAddress(uid: string, data: any) {
    const user = await this.userRepository.findOne({ where: { user_id: uid } });
    if (!user) throw new NotFoundException('User not found');
    user.addresses = user.addresses || [];
    user.addresses.push({ ...data, _id: crypto.randomBytes(8).toString('hex') }); // Generating a mock _id for compatibility
    return await this.userRepository.save(user);
  }

  async deleteAddress(uid: string, data: any) {
    const user = await this.userRepository.findOne({ where: { user_id: uid } });
    if (!user) throw new NotFoundException('User not found');
    user.addresses = user.addresses.filter((addr: any) => addr._id !== data._id);
    return await this.userRepository.save(user);
  }

  async updateAddress(uid: string, addressId: string, data: any) {
    const user = await this.userRepository.findOne({ where: { user_id: uid } });
    if (!user) throw new NotFoundException('User not found');
    user.addresses = user.addresses.map((addr: any) => (addr._id === addressId ? { ...addr, ...data } : addr));
    return await this.userRepository.save(user);
  }


  async getCategory(category: string, limit: number, page: number) {
    const skip = (page - 1) * limit;
    const data = await this.productRepository.find({
      where: {
        is_deleted: false,
        product_category_name: category,
      },
      skip,
      take: Number(limit),
    });
    return data;
  }

  async getAllCategory() {
    const categories = await this.productRepository
      .createQueryBuilder('p')
      .select('DISTINCT p.product_category_name', 'product_category_name')
      .where('p.is_deleted = :isDeleted', { isDeleted: false })
      .getRawMany();

    return categories.map((c) => c.product_category_name).filter(Boolean).sort();
  }



  async updateCart(uid: string, pid: string, qty: number) {
    if (qty <= 0) {
      await this.cartRepository.delete({ user_id: uid, product_id: pid });
      return { message: 'Item removed' };
    }

    await this.cartRepository.update({ user_id: uid, product_id: pid }, { quantity: qty });

    return { message: 'Cart updated' };
  }


  async buyAllProducts(dto: BuyAllDto) {
    const { customer_id, payment_type, payment_installments, items, address } = dto;
    const finalAddress = address;
    const order_id = crypto.randomBytes(16).toString('hex');

    return await this.dataSource.transaction(async (manager) => {
      const order = await manager.save(Order, {
        order_id,
        customer_id,
        order_status: 'created',
        order_purchase_timestamp: dayjs().format('YYYY-MM-DD HH:mm:ss'),
        order_estimated_delivery_date: dayjs().add(7, 'day').format('YYYY-MM-DD HH:mm:ss'),
        is_deleted: false,
      });

      let totalPayment = 0;
      const orderItems: any[] = [];
      const mailItems: any[] = [];

      for (let i = 0; i < items.length; i++) {
        const item = items[i];
        const product = await manager.findOne(Product, { where: { product_id: item.product_id } });

        if (!product) {
          throw new NotFoundException(`Product ${item.product_id} not found`);
        }

        if (product.product_qty < item.quantity) {
          throw new BadRequestException(`Insufficient stock for ${item.product_id}`);
        }

        totalPayment += product.price * item.quantity;

        mailItems.push({
          name: product.product_name,
          quantity: item.quantity,
          price: product.price,
        });

        orderItems.push({
          order_id,
          order_item_id: i + 1,
          product_id: item.product_id,
          seller_id: product.seller_id,
          price: product.price,
          freight_value: Math.max(10, Math.min(25, product.price * 0.03)),
          is_deleted: false,
        });


        await manager.decrement(Product, { product_id: item.product_id }, 'product_qty', item.quantity);
      }

      await manager.save(OrderItem, orderItems);

      const payment = await manager.save(Payment, {
        order_id,
        payment_sequential: 1,
        payment_type,
        payment_installments,
        payment_value: totalPayment,
        is_deleted: false,
      });

      const customer = await manager.findOne(User, { where: { user_id: customer_id } });

      if (customer?.email) {
        this.mailService
          .sendOrderConfirmation(customer.email, {
            orderId: order_id,
            totalAmount: totalPayment,
            items: mailItems,
          })
          .catch((err) => console.error('Email notification failed:', err));
      }

      return {
        message: 'Bulk order placed successfully',
        order,
        orderItems,
        payment,
      };
    });
  }
}

