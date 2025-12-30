export const sendResponse = (
  res: any,
  statusCode: any,
  status: any,
  message: any,
  data: any,
  error: any,
) => {
  const response = {
    status: status,
    message: message,
    data: data,
    token: data?.token,
    error: error,
  };

  delete response?.data?.token;

  res.status(statusCode).json(response);
};

export function formatDate(date: any): string {
  const year = String(date?.getFullYear()).slice(-2);
  const month = String(date?.getMonth() + 1).padStart(2, '0');
  const day = String(date?.getDate()).padStart(2, '0');
  let hours = date?.getHours();
  const minutes = String(date?.getMinutes()).padStart(2, '0');
  const meridiem = hours < 12 ? 'AM' : 'PM';

  if (hours > 12) {
    hours -= 12;
  } else if (hours === 0) {
    hours = 12;
  }

  const formattedHours = String(hours).padStart(2, '0');
  const formattedDate = `${day}/${month}/${year} ${formattedHours}:${minutes} ${meridiem}`;
  return formattedDate;
}
