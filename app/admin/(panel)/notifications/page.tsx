import NotificationForm from "./NotificationForm";

export default function NotificationsPage() {
  return (
    <div className="max-w-xl">
      <h1 className="mb-1 text-2xl font-extrabold">Notifications</h1>
      <p className="mb-5 text-sm text-gray-600">
        Envoie une promotion aux téléphones qui ont activé les notifications. Teste d abord sur « Moi seulement ».
      </p>
      <NotificationForm />
    </div>
  );
}