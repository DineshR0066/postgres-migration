import { UpdatePaymentDto } from './dto/update.payment.dto';
import { CreatePaymentDto } from './dto/create.payment.dto';
import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, ILike } from 'typeorm';
import { Payment } from './entities/payment.entity';

@Injectable()
export class PaymentsService {
  constructor(
    @InjectRepository(Payment)
    private paymentRepository: Repository<Payment>,
  ) {}

  async getPaymentByPage(page: number, limit: number) {
    const skip = (page - 1) * limit;
    const [data, total] = await this.paymentRepository.findAndCount({
      where: { is_deleted: false },
      skip,
      take: limit,
    });

    return {
      page,
      limit,
      totalPayments: total,
      totalPages: Math.ceil(total / limit),
      payments: data,
    };
  }

  async getPaymentById(id: number) {
    const payment = await this.paymentRepository.findOne({
      where: { id, is_deleted: false },
    });
    if (!payment) {
      throw new NotFoundException('payment not found');
    }
    return payment;
  }

  async searchByType(type: string) {
    const payments = await this.paymentRepository.find({
      where: {
        payment_type: ILike(`%${type}%`),
        is_deleted: false,
      },
      take: 20,
    });
    return payments;
  }

  async getTotalPaymentByType(type: string) {
    const result = await this.paymentRepository
      .createQueryBuilder('p')
      .select('p.payment_type', '_id')
      .addSelect('SUM(p.payment_value)', 'totalPayment')
      .where('p.payment_type = :type', { type })
      .andWhere('p.is_deleted = :isDeleted', { isDeleted: false })
      .groupBy('p.payment_type')
      .getRawOne();

    return result ? [result] : [];
  }

  async createPayment(createPaymentDto: CreatePaymentDto) {
    return await this.paymentRepository.save(createPaymentDto);
  }

  async updatePayment(id: number, updatePaymentdto: UpdatePaymentDto) {
    await this.paymentRepository.update({ id, is_deleted: false }, updatePaymentdto);
    const updatedPayment = await this.paymentRepository.findOne({ where: { id, is_deleted: false } });
    if (!updatedPayment) throw new NotFoundException('payment not found');
    return updatedPayment;
  }

  async deletePayment(id: number) {
    await this.paymentRepository.update({ id, is_deleted: false }, { is_deleted: true });
    const deletedPayment = await this.paymentRepository.findOne({ where: { id } });
    if (!deletedPayment) throw new NotFoundException('payment not found');
    return deletedPayment;
  }
}


