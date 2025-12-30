import {
  Injectable,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
} from '@nestjs/common';
import { Observable } from 'rxjs';

@Injectable()
export class RegionGuard implements CanActivate {
  canActivate(
    context: ExecutionContext,
  ): boolean | Promise<boolean> | Observable<boolean> {
    const request = context.switchToHttp().getRequest();

    // Assuming user information contains isAdmin flag
    const isAdmin = request.user.isAdmin;

    // If the user is an admin, skip region check
    if (isAdmin) {
      return true;
    }

    const url = request.route.path.split('/')[3]; // Get the original URL
    const method = request.method; // Get the request method (GET, POST, etc.)

    // Assuming user information contains permissions array
    const userPermissions = request.user.permissions || [];

    // Find module permissions corresponding to the requested route
    const modulePermissions = userPermissions.find(
      (permission) => permission.moduleUrl === `/${url}`,
    );

    if (!modulePermissions) {
      throw new ForbiddenException(
        `You don't have permission to access this module: ${url}`,
      );
    }

    // Map HTTP methods to activity functions
    const methodToActivityFunction = {
      GET: 'view',
      POST: 'add',
      PUT: 'edit',
      PATCH: 'edit',
      DELETE: 'delete',
    };

    const activityFunction = methodToActivityFunction[method];

    // Check if the requested method's activity is allowed for the module
    const activity = modulePermissions.moduleActivities.find(
      (activity) =>
        activity.activityFunction === activityFunction && activity.isSelected,
    );

    if (!activity) {
      throw new ForbiddenException(
        `You don't have permission to perform ${method} on this module`,
      );
    }

   
    const userRegions = request.user.overview.region.map((region) =>
      region.toString(),
    );

   
    request.regionIdFromReq = userRegions.slice(0)
    
    
    return true; // or your region validation logic
  }
}
