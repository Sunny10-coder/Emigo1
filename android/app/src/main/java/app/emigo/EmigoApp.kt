package app.emigo

import android.app.Application

class EmigoApp : Application() {
    lateinit var store: Store
        private set

    override fun onCreate() {
        super.onCreate()
        store = Store(this)
        Notifier.ensure(this)
    }
}
