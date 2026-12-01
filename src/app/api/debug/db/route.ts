import { NextResponse } from 'next/server'
import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()

export async function GET() {
  try {
    const [productCount, userCount, orderCount, sliderCount] = await Promise.all([
      prisma.product.count(),
      prisma.user.count(),
      prisma.order.count(),
      prisma.homeSlider.count(),
    ])

    return NextResponse.json({
      products: productCount,
      users: userCount,
      orders: orderCount,
      homeSliders: sliderCount,
      status: 'connected'
    })
  } catch (e) {
    return NextResponse.json({ 
      error: String(e),
      status: 'error'
    }, { status: 500 })
  } finally {
    await prisma.$disconnect()
  }
}