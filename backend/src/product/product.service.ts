import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, ILike } from 'typeorm';
import { Product } from './entities/product.entity';
import { CreateProductDto, UpdateProductDto } from './../seller/dto/seller.dto';

@Injectable()
export class ProductService {
  constructor(
    @InjectRepository(Product)
    private productRepository: Repository<Product>,
  ) {}

  async getAllProduct() {
    const data = await this.productRepository.find({
      where: { is_deleted: false },
    });
    return data;
  }

  async createProduct(product: CreateProductDto) {
    const data = await this.productRepository.save({
      ...product,
      is_deleted: false,
    });
    return data;
  }

  async getSearch(name: string) {
    const data = await this.productRepository.find({
      where: {
        product_category_name: ILike(`%${name}%`),
        is_deleted: false,
      },
    });
    return data;
  }

  async deleteProduct(pid?: string, pname?: string) {
    if (pid) {
      await this.productRepository.update(
        { product_id: pid },
        { is_deleted: true },
      );
      return 'deleted successfully';
    }
    await this.productRepository.update(
      { product_category_name: pname },
      { is_deleted: true },
    );
    return 'deleted successfully';
  }

  async updateProduct(pid?: string, upd?: UpdateProductDto) {
    if (!pid || !upd) {
      return 'nothing to update';
    }
    await this.productRepository.update({ product_id: pid }, upd as any);
    return 'success';
  }

}

