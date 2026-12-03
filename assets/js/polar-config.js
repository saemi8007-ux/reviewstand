/* ReviewStand - Polar checkout and license configuration.
 *
 * Nothing here is a fake link. While a value is empty the app says so plainly
 * and keeps every free feature working; filling in the four values below after
 * creating the $29 product in the Polar dashboard switches checkout on with no
 * other code change.
 *
 * Where each value comes from (Polar dashboard -> Products -> ReviewStand Pro):
 *   organizationId   Settings -> Organization -> Organization ID
 *   productId        the product's URL / id (prod_...)
 *   benefitId        Benefits -> the license-key benefit attached to the product
 *   checkoutUrl      Product -> Share -> Checkout link (https://buy.polar.sh/...)
 */
window.REVIEWSTAND_CONFIG = {
  version: "1.0.0",

  /* Shown in the footer, on legal pages and on the checkout-pending notice. */
  supportEmail: "saemi8007@gmail.com",

  product: {
    name: "ReviewStand Pro",
    price: "$29",
    period: "one-time"
  },

  free: {
    /* Free exports carry this line; Pro removes it. */
    watermark: true
  },

  polar: {
    organizationId: "3703f1e6-a7ff-4b73-b2a1-d24f030803bf",
    productId: "",
    benefitId: "",
    checkoutUrl: "https://buy.polar.sh/polar_cl_iACI67saf9dXKjXHRqav8Ae3do67x29e1D1B94CyW8B",
    customerPortalUrl: "",

    /* Public customer-portal endpoints. Safe to call from a browser. */
    api: {
      validate: "https://api.polar.sh/v1/customer-portal/license-keys/validate",
      activate: "https://api.polar.sh/v1/customer-portal/license-keys/activate",
      deactivate: "https://api.polar.sh/v1/customer-portal/license-keys/deactivate"
    }
  }
};
