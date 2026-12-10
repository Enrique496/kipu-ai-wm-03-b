import { Booking, ResourceItem, ServiceItem, VerticalConfig } from '../types';

export interface SlotStatus {
  timeSlot: string;
  resourceId: string;
  resourceName: string;
  available: boolean;
  remainingCapacity: number;
  totalCapacity: number;
  booking?: Booking;
}

export class BookingEngine {
  private getBookings: () => Booking[];
  private saveBookings: (bookings: Booking[]) => void;

  constructor(
    getBookings: () => Booking[],
    saveBookings: (bookings: Booking[]) => void
  ) {
    this.getBookings = getBookings;
    this.saveBookings = saveBookings;
  }

  public getTodayDateString(): string {
    return '2026-11-13';
  }

  public generateTimeGrid(config: VerticalConfig): string[] {
    if (config.mode === 'DAILY_CAPACITY') {
      return config.resources.map((r) => r.departureTime || '09:00');
    }

    const startHour = parseInt(config.openHour.split(':')[0], 10);
    const endHour = parseInt(config.closeHour.split(':')[0], 10);
    const slots: string[] = [];

    for (let h = startHour; h < endHour; h++) {
      slots.push(`${h.toString().padStart(2, '0')}:00`);
    }
    return slots;
  }

  public getScheduleMatrix(config: VerticalConfig, date = this.getTodayDateString()): SlotStatus[] {
    const allBookings = this.getBookings().filter(
      (b) => b.verticalId === config.id && b.date === date && b.status === 'CONFIRMED'
    );

    const matrix: SlotStatus[] = [];

    if (config.mode === 'DAILY_CAPACITY') {
      for (const resource of config.resources) {
        const timeSlot = resource.departureTime || '09:00';
        const totalCap = resource.dailyCapacity || 15;
        const resourceBookings = allBookings.filter((b) => b.resourceId === resource.id);
        const occupiedPax = resourceBookings.reduce((sum, b) => sum + (b.pax || 1), 0);
        const remaining = Math.max(0, totalCap - occupiedPax);

        matrix.push({
          timeSlot,
          resourceId: resource.id,
          resourceName: resource.name,
          available: remaining > 0,
          remainingCapacity: remaining,
          totalCapacity: totalCap,
          booking: resourceBookings[resourceBookings.length - 1],
        });
      }
      return matrix;
    }

    const hours = this.generateTimeGrid(config);
    for (const timeSlot of hours) {
      for (const resource of config.resources) {
        const match = allBookings.find(
          (b) => b.resourceId === resource.id && b.timeSlot === timeSlot
        );
        matrix.push({
          timeSlot,
          resourceId: resource.id,
          resourceName: resource.name,
          available: !match,
          remainingCapacity: match ? 0 : 1,
          totalCapacity: 1,
          booking: match,
        });
      }
    }

    return matrix;
  }

  public createBooking(params: {
    config: VerticalConfig;
    customerPhone: string;
    customerName: string;
    serviceId?: string;
    resourceId?: string;
    timeSlot?: string;
    pax?: number;
    date?: string;
  }): { success: boolean; booking?: Booking; message: string } {
    const { config, customerPhone, customerName } = params;
    const date = params.date || this.getTodayDateString();
    const pax = params.pax && params.pax > 0 ? params.pax : 1;

    const service: ServiceItem =
      config.services.find((s) => s.id === params.serviceId) || config.services[0];

    let resource: ResourceItem | undefined = config.resources.find(
      (r) => r.id === params.resourceId
    );

    const bookings = this.getBookings();
    const verticalBookings = bookings.filter(
      (b) => b.verticalId === config.id && b.date === date && b.status === 'CONFIRMED'
    );

    if (config.mode === 'DAILY_CAPACITY') {
      if (!resource) {
        const serviceIdx = config.services.findIndex((s) => s.id === service.id);
        resource = config.resources[serviceIdx >= 0 ? serviceIdx : 0] || config.resources[0];
      }

      const totalCap = resource.dailyCapacity || 15;
      const usedPax = verticalBookings
        .filter((b) => b.resourceId === resource!.id)
        .reduce((sum, b) => sum + (b.pax || 1), 0);

      if (usedPax + pax > totalCap) {
        return {
          success: false,
          message: `Lo sentimos, solo quedan *${Math.max(
            0,
            totalCap - usedPax
          )} cupos* disponibles hoy para *${resource.name}*.`,
        };
      }

      const newBooking: Booking = {
        id: `BK-${Math.floor(100 + Math.random() * 900)}`,
        verticalId: config.id,
        customerPhone,
        customerName: customerName || 'Cliente WhatsApp',
        serviceId: service.id,
        serviceName: service.name,
        resourceId: resource.id,
        resourceName: resource.name,
        date,
        timeSlot: resource.departureTime || '09:00',
        pax,
        price: service.price * pax,
        status: 'CONFIRMED',
        createdAt: new Date().toISOString(),
      };

      bookings.push(newBooking);
      this.saveBookings(bookings);

      return {
        success: true,
        booking: newBooking,
        message: `✅ *¡Reserva de Tour Confirmada!*\n\n🌋 *Tour:* ${resource.name}\n🎟️ *Pase:* ${service.name}\n👥 *Cupos:* ${pax} persona(s)\n💵 *Total:* ${config.currency} ${newBooking.price}\n🔖 *Código:* ${newBooking.id}`,
      };
    }

    // Modo SPECIALIST_SLOTS
    const validHours = this.generateTimeGrid(config);
    const requestedSlot =
      params.timeSlot && validHours.includes(params.timeSlot)
        ? params.timeSlot
        : validHours.find((slot) =>
            config.resources.some(
              (res) =>
                !verticalBookings.some(
                  (b) => b.resourceId === res.id && b.timeSlot === slot
                )
            )
          ) || '16:00';

    if (!resource) {
      resource = config.resources.find(
        (res) =>
          !verticalBookings.some(
            (b) => b.resourceId === res.id && b.timeSlot === requestedSlot
          )
      );
    } else {
      const isTaken = verticalBookings.some(
        (b) => b.resourceId === resource!.id && b.timeSlot === requestedSlot
      );
      if (isTaken) {
        const alternativeSlots = validHours.filter(
          (slot) =>
            !verticalBookings.some(
              (b) => b.resourceId === resource!.id && b.timeSlot === slot
            )
        );
        return {
          success: false,
          message: `⚠️ *${resource.name}* ya tiene una cita reservada a las *${requestedSlot}*. Horarios libres con ${resource.name}: ${
            alternativeSlots.slice(0, 4).join(', ') || 'ninguno hoy'
          }.`,
        };
      }
    }

    if (!resource) {
      return {
        success: false,
        message: `⚠️ Todos nuestros especialistas están ocupados a las *${requestedSlot}*. Por favor elige otra hora entre ${config.openHour} y ${config.closeHour}.`,
      };
    }

    const newBooking: Booking = {
      id: `BK-${Math.floor(100 + Math.random() * 900)}`,
      verticalId: config.id,
      customerPhone,
      customerName: customerName || 'Cliente WhatsApp',
      serviceId: service.id,
      serviceName: service.name,
      resourceId: resource.id,
      resourceName: resource.name,
      date,
      timeSlot: requestedSlot,
      pax: 1,
      price: service.price,
      status: 'CONFIRMED',
      createdAt: new Date().toISOString(),
    };

    bookings.push(newBooking);
    this.saveBookings(bookings);

    return {
      success: true,
      booking: newBooking,
      message: `✅ *¡Cita Confirmada en ${config.businessName}!*\n\n✨ *Servicio:* ${service.name}\n👤 *Especialista:* ${resource.name}\n🕙 *Hora:* ${requestedSlot} (Hoy)\n💵 *Total:* ${config.currency} ${service.price}\n🔖 *Código:* ${newBooking.id}`,
    };
  }

  public cancelLastBookingByPhone(
    config: VerticalConfig,
    customerPhone: string
  ): { cancelled: boolean; booking?: Booking; message: string } {
    const bookings = this.getBookings();
    const target = [...bookings]
      .reverse()
      .find(
        (b) =>
          b.verticalId === config.id &&
          b.customerPhone === customerPhone &&
          b.status === 'CONFIRMED'
      );

    if (!target) {
      return {
        cancelled: false,
        message: 'No encontramos ninguna reserva activa asociada a tu número para hoy.',
      };
    }

    target.status = 'CANCELLED';
    this.saveBookings(bookings);

    return {
      cancelled: true,
      booking: target,
      message: `🗑️ Tu reserva *${target.id}* (${target.serviceName} a las ${target.timeSlot}) ha sido cancelada y el horario quedó liberado.`,
    };
  }
}