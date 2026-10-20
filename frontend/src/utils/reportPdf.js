export function downloadReportPdf() {
  const originalTitle = document.title
  document.title = 'WellNexa Assessment Report'
  document.body.classList.add('printing-report')

  const restoreScreen = () => {
    document.body.classList.remove('printing-report')
    document.title = originalTitle
  }

  window.addEventListener('afterprint', restoreScreen, { once: true })
  try {
    window.print()
  } catch (error) {
    window.removeEventListener('afterprint', restoreScreen)
    restoreScreen()
    throw error
  }
}
