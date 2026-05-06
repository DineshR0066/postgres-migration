import { HttpException, HttpStatus, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, ILike } from 'typeorm';
import { User } from 'src/user/entities/user.entity';
import { CreateSellerDto } from './dto/admin.dto';
import { MailService } from 'src/mail/mail.service';
import * as bcrypt from 'bcrypt';
import { BadRequestException } from '@nestjs/common';
import * as crypto from 'crypto';

@Injectable()
export class AdminService {
  constructor(
    @InjectRepository(User) private userRepository: Repository<User>,
    private mailService: MailService,
  ) {}

  async getAdmin(email: string) {
    const admin = await this.userRepository.findOne({
      where: {
        email,
        is_deleted: false,
      },
      select: ['username', 'email', 'role', 'city', 'state', 'zip_code'],
    });
    return admin;
  }

  async getAllSeller(limit?: number, offset?: number) {
    const data = await this.userRepository.find({
      where: {
        is_deleted: false,
        role: 'seller',
      },
      skip: Number(offset),
      take: Number(limit),
    });

    return data.map((user) => ({
      id: user.id,
      seller_id: user.user_id,
      seller_name: user.username,
      seller_email: user.email,
      seller_city: user.city,
      seller_state: user.state,
      seller_zip_code: user.zip_code,
    }));
  }

  async deleteSeller(sid: string) {
    // Assuming sid could be the numeric id or the string user_id
    const res = await this.userRepository.update({ user_id: sid, is_deleted: false }, { is_deleted: true });
    if (res.affected === 0) {
      throw new NotFoundException('Seller not found or already deleted');
    }
    return { message: 'success' };
  }

  async getAllCustomer(limit?: number, offset?: number) {
    const data = await this.userRepository.find({
      where: {
        is_deleted: false,
        role: 'customer',
      },
      skip: Number(offset),
      take: Number(limit),
    });

    return data.map((user) => ({
      customer_id: user.user_id,
      customer_name: user.username,
      customer_email: user.email,
      customer_city: user.city,
      customer_state: user.state,
      customer_zip_code: user.zip_code,
    }));
  }

  async addSeller(seller: CreateSellerDto) {
    const email = seller.email.toLowerCase().trim();
    const emailExists = await this.userRepository.findOne({ where: { email, is_deleted: false } });
    if (emailExists) {
      throw new BadRequestException('Email already exists');
    }
    const rawPassword = seller.password;
    const pass = await bcrypt.hash(rawPassword, 10);
    seller.password = pass;
    const userId = crypto.randomBytes(16).toString('hex');

    const data = await this.userRepository.save({
      ...seller,
      role: 'seller',
      is_deleted: false,
      user_id: userId,
    });

    if (!data) {
      throw new HttpException('cannot add Data', HttpStatus.BAD_REQUEST);
    }
    await this.mailService.sendSellerCredentials(data.email, data.username, rawPassword);
    return { message: 'successfuly added' };
  }

  async getCount() {
    const data = await this.userRepository
      .createQueryBuilder('u')
      .select('u.city', 'city')
      .addSelect('COUNT(*)', 'count')
      .where('u.is_deleted = :isDeleted', { isDeleted: false })
      .andWhere('u.role = :role', { role: 'customer' })
      .groupBy('u.city')
      .orderBy('count', 'DESC')
      .getRawMany();

    return data.map((item) => ({
      city: item.city,
      count: parseInt(item.count, 10),
    }));
  }

  async searchUser(city: string, limit: number, offset: number) {
    const users = await this.userRepository.find({
      where: {
        is_deleted: false,
        city: ILike(`%${city}%`),
      },
      skip: Number(offset),
      take: Number(limit),
    });

    const grouped = users.reduce((acc: any, user) => {
      const role = user.role;
      if (!acc[role]) {
        acc[role] = {
          _id: role,
          users: [],
          count: 0,
        };
      }
      acc[role].users.push({
        user_id: user.user_id,
        email: user.email,
        username: user.username,
        role: user.role,
      });
      acc[role].count++;
      return acc;
    }, {});

    return Object.values(grouped);
  }
}

