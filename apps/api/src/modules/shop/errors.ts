export type ShopErrorCode = "SHOP_VALIDATION" | "SHOP_NOT_FOUND" | "SHOP_CONFLICT";

export class ShopDomainError extends Error {
  constructor(
    public readonly code: ShopErrorCode,
    message: string,
    public readonly statusCode: 404 | 409 | 422,
  ) {
    super(message);
  }
}
