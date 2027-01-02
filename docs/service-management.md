# Service management

Open **Admin → Service Management** to manage businesses, printing orders, barbershop appointments, payments and settlements.

## Business profiles

Use Businesses to add or edit a profile. Upload a JPEG, PNG or WebP image up to 5 MB and preview it before saving. Published profiles can be shown in the directory or shared by direct link. Edit services and prices in ETB within the profile editor. Barbershop profiles also have editable appointment times.

New barbershops start with half-hour slots from 09:00 to 11:30 and 13:00 to 17:30. Administrators should adjust these to the business's actual hours before publishing. A slot is reserved while an order is active and becomes available again when cancelled.

## Orders

Students can find their orders and current PDF receipts under Account → My activity. Printing orders include a document download for administrators. Admins can review payment references and update fulfillment in the order detail dialog. Fulfillment beyond submission requires a verified payment.

Printing delivery uses a fixed 9.00 ETB fee so the upfront amount is known before payment. This replaces the previous random 8–10 ETB fee. Barber settlements count verified, non-cancelled barbershop orders for the selected day.

## Deployment

Apply database migration `014_service_fulfillment.sql` before starting the updated API. Run `pnpm db:migrate` from the repository root using the target database configuration. The migration adds fulfillment status and default appointment times. Existing orders begin with the submitted fulfillment status.

The web and API should be deployed together because the new screens use the new endpoints.
