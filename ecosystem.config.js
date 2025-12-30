module.exports = {
  apps: [{
    name: 'dev-admin-backend-app',
    script: 'dist/src/main.js', // path to your compiled NestJS entry file
    instances: 'max', // use all CPU cores
    exec_mode: 'cluster', // cluster mode for better performance
    autorestart: true, // enable auto-restart
    restart_delay: 5000, // delay between restarts (ms)
    node_args: '--max-old-space-size=6144',
    max_memory_restart: '2G', // restart if memory exceeds 1GB
    env: {
      NODE_ENV: 'production',
    },
    // Advanced error handling
    min_uptime: 10000, // consider app "started" after 10 seconds
    listen_timeout: 8000, // time before forcing a reload if app not listening
    kill_timeout: 2000, // time before sending SIGKILL
    // Log settings
    error_file: './logs/error.log',
    out_file: './logs/out.log',
    merge_logs: true,
    log_date_format: 'YYYY-MM-DD HH:mm Z',
  }]
};
